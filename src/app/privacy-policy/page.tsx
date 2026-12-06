import "@/app/display.css";
import "@/app/supporting-pages.css";

export default function PrivacyPage() {
  return (
    <div className="club-display supporting-page info-page">
      <main className="supporting-content">
        <header className="info-intro">
          <h1 className="info-title">Privacy Policy</h1>
          <p className="info-lede">Last Updated: January 23, 2024</p>
        </header>

        <div className="policy">
          <section>
            <h2>Introduction</h2>
            <p>
              Yale Clubs is an app designed for the Yale community to display information about upcoming campus events.
              To provide this service, we collect and use limited data as described below.
            </p>
          </section>

          <section>
            <h2>Data We Collect</h2>
            <ul>
              <li>
                <strong>Yale CAS Sign-In:</strong> Used for account creation and login, providing us with your name and
                email address.
              </li>
              <li>
                <a className="supporting-link" href="https://yalies.io/apidocs" target="_blank" rel="noreferrer">
                  <strong>Yalies API:</strong>
                </a>{" "}
                We fetch your email detect which clubs you are in leadership positions of.
              </li>
              <li>
                <strong>Cookies:</strong> Used for login and session management.
              </li>
              <li>
                <strong>Analytics:</strong> Google Analytics collects anonymized browsing behavior to improve the app.
              </li>
            </ul>
          </section>

          <section>
            <h2>Data Sharing</h2>
            <p>We do not share your personal data with third parties except:</p>
            <ul>
              <li>To comply with legal requirements.</li>
              <li>For internal use, such as assigning users to teams within the app.</li>
              <li>As required by Google Analytics for anonymized data collection.</li>
            </ul>
          </section>

          <section>
            <h2>Your Rights</h2>
            <p>
              We do not persist any information associated with your account. There is no data to delete as everything
              is session based.
            </p>
          </section>

          <section>
            <h2>Cookies and Analytics</h2>
            <p>
              Cookies help manage sessions, and Google Analytics helps us improve the app by analyzing anonymous usage
              data. For more details, visit{" "}
              <a
                className="supporting-link"
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
              >
                Google’s Privacy Policy
              </a>
              .
            </p>
          </section>

          <section>
            <h2>Contact Us</h2>
            <p>
              If you have questions about this Privacy Policy, contact us at{" "}
              <a className="supporting-link" href="mailto:yalecomputersociety@gmail.com">
                yalecomputersociety@gmail.com
              </a>
              .
            </p>
          </section>

          <section>
            <h2>Limited Use Agreement</h2>
            <p>
              This app complies with the{" "}
              <a
                className="supporting-link"
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
              >
                Google API Services User Data Policy
              </a>
              , including Limited Use requirements.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
