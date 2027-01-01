import { useLocation } from "react-router";
import { Kicker, Button } from "../ui";
export default function Policy() {
  const privacy = useLocation().pathname === "/privacy";
  return (
    <div className="wrap page narrow prose">
      <Kicker>Intervised</Kicker>
      <h1>{privacy ? "Privacy" : "Terms"}</h1>
      {privacy ? (
        <>
          <h2>When you get in touch</h2>
          <p>
            We collect the name, email address, message and project preferences
            you submit so we can review your inquiry and respond. Please leave
            out passwords, confidential records and private files.
          </p>
          <p>
            Vercel hosts this site. Cloudflare processes the form and stores
            your message in a private database for the studio team. These
            services may process technical information such as your IP address
            to deliver the site and prevent abuse.
          </p>
          <h2>Orders and licenses</h2><p>We store order details, the terms accepted and payment references in Cloudflare. Square processes card information. This browser saves private order keys. Use a trusted device and save your records before clearing site data.</p>
          <h2>On your device</h2>
          <p>
            The Lab generates sound in your browser. It does not record you. We
            don’t use advertising trackers on this site.
          </p>
          <h2>Your information</h2>
          <p>
            To ask about your information, request a correction or ask us to
            delete an inquiry, email{" "}
            <a href="mailto:contact@intervised.com">contact@intervised.com</a>.
            Include your reference if you have it.
          </p>
        </>
      ) : (
        <>
          <h2>Inquiries and quotes</h2>
          <p>
            A reference confirms we’ve received your request. Services are
            subject to availability. Sending a request does not reserve a
            session, create a contract or authorize a payment.
          </p>
          <h2>Fixed-price orders</h2><p>Review the package and included revisions before checkout. The remaining balance is due before final delivery. A session is confirmed when your order shows a confirmed appointment. Request changes, refunds or cancellation through My orders or contact the studio with your order number. Additional work requires agreement.</p>
          <h2>Before custom work begins</h2>
          <p>
            We’ll agree on scope, fees, scheduling, cancellation, rights,
            revisions and delivery in writing before work begins. Please share
            only materials you have permission to use.
          </p>
          <h2>Studio studies</h2>
          <p>
            Our studies and reel illustrate the work we do and include generated
            images. The scenes are creative examples. Please ask us before
            reusing studio content.
          </p>
        </>
      )}
      <Button to="/contact">Contact the studio</Button>
    </div>
  );
}
