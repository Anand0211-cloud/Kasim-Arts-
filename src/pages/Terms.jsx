import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Legal.css';

const Terms = () => {
    useEffect(() => {
        window.scrollTo(0, 0);
        document.title = 'Terms & Conditions | Kasim Arts';
    }, []);

    return (
        <div className="legal-page">
            <div className="container legal-container">
                <header className="legal-header">
                    <span className="legal-eyebrow">Kasim Arts • B2B Website Terms</span>
                    <h1 className="page-title">Terms &amp; Conditions</h1>
                    <div className="legal-meta">
                        <span>Effective Date: December 2026</span>
                        <span>•</span>
                        <span>kasimarts.com</span>
                    </div>
                </header>

                <article className="legal-card">
                    <p className="legal-intro">
                        By accessing or using <strong>kasimarts.com</strong>, you agree to the following Terms &amp; Conditions
                        governing your use of our digital catalog, journal, and B2B inquiry services.
                    </p>

                    <section className="legal-section">
                        <h2>1. B2B Inquiries &amp; Quotations</h2>
                        <p>
                            Submitting a wholesale, custom manufacturing, or partnership form on our website constitutes a business
                            inquiry and not a binding purchase order. Pricing, Minimum Order Quantities (MOQ), lead times, and
                            international shipping terms are finalized separately via formal proforma invoice and written confirmation.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>2. Handloom Craftsmanship &amp; Color Representation</h2>
                        <p>
                            Kasim Arts specializes in authentic Banarasi handloom silk, organza, brocade, and artisanal textiles.
                            Subtle variations in weave texture, zari lustre, and dye shade are natural hallmarks of genuine
                            handcrafted textiles. Screen settings may also affect color display; we recommend requesting physical
                            fabric swatches prior to bulk production.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>3. Intellectual Property &amp; Custom Designs</h2>
                        <ul>
                            <li>
                                All photography, woven motif visuals, editorial content, logos, and branding on this site are the
                                property of Kasim Arts and may not be reproduced or redistributed commercially without prior written
                                consent.
                            </li>
                            <li>
                                For private-label and bespoke B2B manufacturing orders, client-supplied patterns and design files
                                are treated with strict confidentiality and IP protection.
                            </li>
                        </ul>
                    </section>

                    <section className="legal-section">
                        <h2>4. Governing Jurisdiction</h2>
                        <p>
                            These Terms &amp; Conditions are governed by the laws of India, with jurisdiction in Varanasi, Uttar
                            Pradesh, unless otherwise specified in a signed international B2B supply agreement.
                        </p>
                    </section>

                    <div className="legal-contact-box">
                        <div>
                            <h3>Need Clarification on Wholesale Terms?</h3>
                            <p>
                                Reach our Varanasi export desk at{' '}
                                <a href="mailto:info@kasimarts.com" className="legal-inline-link">info@kasimarts.com</a> or{' '}
                                <a href="tel:+919278181550" className="legal-inline-link">+91 92781 81550</a>.
                            </p>
                        </div>
                        <Link to="/contact" className="btn-primary">
                            Contact B2B Desk
                        </Link>
                    </div>
                </article>

                <div className="legal-footer-nav">
                    <Link to="/">← Back to Home</Link>
                    <Link to="/privacy">View Privacy Policy →</Link>
                </div>
            </div>
        </div>
    );
};

export default Terms;
