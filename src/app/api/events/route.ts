import connectToDatabase from "@/lib/mongodb";
import Event from "@/lib/models/Event";
import { NextResponse } from "next/server";
import { Tag } from "@/lib/models/Event";
import UpdateLog from "@/lib/models/Updates";
import { cookies } from "next/headers";
import { console } from "inspector";
import jwt from "jsonwebtoken";
import { deleteImage, getFormData, uploadImage } from "@/lib/serverUtils";
import { checkCanCreate, checkCanManage, sameClubs } from "@/lib/eventPermissions";

const generateChangeLog = (
  original: {
    name?: string;
    description?: string;
    location?: string;
    clubs?: string[];
    start?: Date;
    end?: Date;
  },
  updates: {
    name?: string;
    description?: string;
    location?: string;
    clubs?: string[];
    start?: Date;
    end?: Date;
  },
): string => {
  const changes: string[] = [];

  if (original.name !== updates.name) {
    changes.push(`Name changed from "${original.name}" to "${updates.name}"`);
  }

  if (original.description !== updates.description) {
    changes.push(`Description updated`);
  }

  if (original.location !== updates.location) {
    changes.push(`Location changed from "${original.location}" to "${updates.location}"`);
  }

  if (JSON.stringify(original.clubs) !== JSON.stringify(updates.clubs)) {
    changes.push(`Clubs changed from [${original.clubs?.join(", ")}] to [${updates.clubs?.join(", ")}]`);
  }

  if (original.start?.toString() !== updates.start?.toString()) {
    changes.push(`Start time updated from ${original.start} to ${updates.start}`);
  }

  if (original.end?.toString() !== updates.end?.toString()) {
    changes.push(`End time updated from ${original.end} to ${updates.end}`);
  }

  return changes.join(", ");
};

// Events are public (they're imported from YaleConnect's public feed), so listing them needs no sign-in.
// createdBy holds the poster's email and nothing on the site uses it, so it isn't sent.
export async function GET(): Promise<NextResponse> {
  try {
    await connectToDatabase();

    const events = await Event.find().select("-createdBy").sort({ start: 1 });

    return NextResponse.json(events, { status: 200 });
  } catch (error) {
    console.error("Error reading savedData.json:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  try {
    await connectToDatabase();

    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    if (!token?.value || !process.env.JWT_SECRET) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const verified = jwt.verify(token.value, process.env.JWT_SECRET) as unknown as {
      netid: string;
      email: string;
      role: string;
    };

    if (!req.headers.get("content-type")?.includes("multipart/form-data")) {
      return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
    }

    const data = await getFormData(req);

    // Validate required fields
    if (!data.name || !data.description || !data.clubs || !data.start || !data.location) {
      return NextResponse.json(
        { error: "Name, description, club, start and location are required fields." },
        { status: 400 },
      );
    }

    // Validate `tags` against Tag enum
    if (data.tags && !data.tags.every((tag: Tag) => Object.values(Tag).includes(tag))) {
      return NextResponse.json({ error: "Invalid tag provided." }, { status: 400 });
    }
    // For now the Events page only lists events imported from YaleConnect (scripts/populate-events.mjs),
    // so posting is limited to admins. To reopen it to club leaders, remove this check.
    if (verified.role !== "admin") {
      return NextResponse.json({ error: "Posting events is turned off for now." }, { status: 403 });
    }

    // Events have one hosting club, which the user must lead (admins may post for any club).
    const canCreate = await checkCanCreate(data.clubs, verified);
    if (!canCreate.ok) {
      return NextResponse.json({ error: canCreate.error }, { status: canCreate.status });
    }

    if (data["flyerFile"] !== undefined) {
      const fileUrl = await uploadImage(data["flyerFile"], "events");
      data["flyer"] = fileUrl;
      data["flyerFile"] = undefined;
    }

    data.createdBy = verified.email;

    const event = new Event({ ...data, createdBy: verified.email });
    const savedEvent = await event.save();

    // Log the creation in UpdateLog asynchronously (non-blocking)
    UpdateLog.create({
      documentId: savedEvent._id,
      updatedBy: verified.email,
      changes: "Event created",
    }).catch((err) => {
      console.error("Failed to create change log:", err);
    });

    return NextResponse.json(savedEvent, { status: 200 });
  } catch (error) {
    console.error("Error creating event:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(req: Request): Promise<NextResponse> {
  try {
    await connectToDatabase();

    const JWT_SECRET = process.env.JWT_SECRET;
    if (!JWT_SECRET) {
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    if (!token?.value) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    interface JWTPayload {
      netid: string;
      email: string;
      role: string;
    }
    const verified = jwt.verify(token.value, JWT_SECRET) as unknown as JWTPayload;

    if (!req.headers.get("content-type")?.includes("multipart/form-data")) {
      return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
    }

    const data = await getFormData(req);

    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Event ID is required." }, { status: 400 });
    }

    // Disallow updates to restricted fields
    const restrictedFields = ["_id", "createdAt", "updatedAt", "createdBy"];
    const validUpdateData = Object.fromEntries(Object.entries(data).filter(([key]) => !restrictedFields.includes(key)));

    if (Object.keys(validUpdateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields provided for update. Restricted fields cannot be updated." },
        { status: 400 },
      );
    }

    // Fetch the original Event data
    const originalEvent = await Event.findById(id);
    if (!originalEvent) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    // Permission comes from the event as stored, not from the clubs in the request.
    const canManage = await checkCanManage(originalEvent.clubs, verified);
    if (!canManage.ok) {
      return NextResponse.json({ error: canManage.error }, { status: canManage.status });
    }
    // Moving the event to another club needs the same rights as creating it there.
    if (data.clubs !== undefined && !sameClubs(originalEvent.clubs, data.clubs)) {
      const canMove = await checkCanCreate(data.clubs, verified);
      if (!canMove.ok) {
        return NextResponse.json({ error: canMove.error }, { status: canMove.status });
      }
    }

    if (data["flyerFile"] !== undefined) {
      if (originalEvent.flyer && originalEvent.flyer.startsWith("https://yaleclubs")) {
        await deleteImage(originalEvent.flyer);
      }
      const fileUrl = await uploadImage(data["flyerFile"], "events");
      validUpdateData["flyer"] = fileUrl;
    }

    // Perform the update
    const updatedEvent = await Event.findByIdAndUpdate(
      id,
      { $set: validUpdateData },
      { new: true, runValidators: true },
    );

    const changeLog = generateChangeLog(
      {
        name: originalEvent.name,
        description: originalEvent.description,
        location: originalEvent.location,
        clubs: originalEvent.clubs,
        start: originalEvent.start,
        end: originalEvent.end,
      },
      {
        name: updatedEvent.name,
        description: updatedEvent.description,
        location: updatedEvent.location,
        clubs: updatedEvent.clubs,
        start: updatedEvent.start,
        end: updatedEvent.end,
      },
    );

    if (!updatedEvent) {
      return NextResponse.json({ error: "Event not found after update." }, { status: 404 });
    }

    if (changeLog) {
      // Save the change log asynchronously (non-blocking)
      UpdateLog.create({
        documentId: id,
        updatedBy: verified.email,
        changes: changeLog,
      }).catch((err) => {
        console.error("Failed to create change log:", err);
      });
    }

    // Respond with the updated club
    return NextResponse.json(updatedEvent, { status: 200 });
  } catch (error) {
    console.error("Error updating event:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: Request): Promise<NextResponse> {
  try {
    await connectToDatabase();

    interface JWTPayload {
      netid: string;
      email: string;
      role: string;
    }

    const cookieStore = await cookies();
    const token = cookieStore.get("token");

    if (!token?.value || !process.env.JWT_SECRET) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const verified = jwt.verify(token?.value, process.env.JWT_SECRET) as unknown as JWTPayload;

    // Get the event ID from the query parameters. Any request body is ignored:
    // permission comes from the stored event's clubs.
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Event ID is required." }, { status: 400 });
    }

    const event = await Event.findById(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const canManage = await checkCanManage(event.clubs, verified);
    if (!canManage.ok) {
      return NextResponse.json({ error: canManage.error }, { status: canManage.status });
    }

    await Event.findByIdAndDelete(id);

    // Respond with a success message
    return NextResponse.json({ message: "Event deleted successfully." }, { status: 200 });
  } catch (error) {
    console.error("Error deleting event:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
