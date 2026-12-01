import './company-details.css';
export function CompanyDetails() {
  return (
    <section className="footer-company" aria-labelledby="footer-company-name">
      <div>
        <h3 id="footer-company-name">Any Hotel Booking Private Limited</h3>
        <dl className="footer-company-identifiers">
          <div>
            <dt>CIN</dt>
            <dd>U79110UW2026PTC252625</dd>
          </div>
          <div>
            <dt>GSTIN</dt>
            <dd>09ABFCA5889E1ZA</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
