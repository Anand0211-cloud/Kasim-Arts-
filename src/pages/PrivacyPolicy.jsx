import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Legal.css';

const PrivacyPolicy = () => {
    useEffect(() => {
        window.scrollTo(0, 0);
        document.title = 'Privacy Policy | Kasim Arts';
    }, []);

    return (
        <div className="legal-page">
            <div className="container legal-container">
                <header className="legal-header">
                    <span className="legal-eyebrow">Kasim Arts • Legal & Data Protection</span>
                    <h1 className="page-title">Privacy Policy</h1>
                    <div className="legal-meta">
                        <span>Effective Date: December 2026</span>
                        <span>•</span>
                        <span>kasimarts.com</span>
                    </div>
                </header>

                <article className="legal-card">
                    <p className="legal-intro">
                        Kasim Arts (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;), a heritage Banarasi textile
                        manufacturer and exporter based in Varanasi, India, respects your privacy and is committed to protecting
                        the personal and business information you share with us through <strong>kasimarts.com</strong>.
                    </p>

                    <section className="legal-section">
                        <h2>1. Information We Collect</h2>
                        <p>When you interact with our website or submit a B2B inquiry, we may collect:</p>
                        <ul>
                            <li>
                                <strong>Inquiry &amp; Contact Information:</strong> Your full name, company name, country/region,
                                business email address, phone/WhatsApp number, nature of inquiry (wholesale, custom manufacturing,
                                or partnership), and message content submitted via our Home or Contact forms.
                            </li>
                            <li>
                                <strong>Basic Website Visit Analytics:</strong> Non-sensitive visit metrics such as the page path
                                visited, referring domain, device type, browser name, language preference, and approximate
                                geographic region (city/country) to help us understand international buyer interest.
                            </li>
                            <li>
                                <strong>Browser Preferences:</strong> Your chosen display language and light/dark theme preference,
                                stored locally in your browser.
                            </li>
                        </ul>
                    </section>

                    <section className="legal-section">
                        <h2>2. How We Use Your Information</h2>
                        <ul>
                            <li>To respond to wholesale, private-label, swatch, and custom weaving inquiries.</li>
                            <li>To route international inquiries to the appropriate regional desk (including India, Europe, and UAE).</li>
                            <li>To share requested catalogs, quotations, production timelines, and export logistics information.</li>
                            <li>To maintain website reliability, security, and improve our digital buyer experience.</li>
                        </ul>
                        <p>
                            We <strong>never sell, rent, or trade</strong> your personal or business contact details to third-party
                            marketers.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>3. Data Storage &amp; Security</h2>
                        <p>
                            Form submissions and website data are transmitted over encrypted HTTPS connections and stored in a
                            secured cloud PostgreSQL database protected by strict Row-Level Security (RLS) access controls. Only
                            authorized Kasim Arts administrators can view or manage submitted B2B inquiries.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>4. Cookies &amp; Local Storage</h2>
                        <p>
                            Our website uses lightweight browser storage (`localStorage` and `sessionStorage`) solely to remember
                            your selected language, light/dark theme, and session navigation state. You may clear or block browser
                            storage at any time via your browser settings.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>5. Third-Party Links</h2>
                        <p>
                            Our website and digital business card include links to external platforms such as WhatsApp, Instagram,
                            Facebook, YouTube, and Google Maps/Reviews. Once you leave our website, your interactions are governed
                            by the privacy policies of those respective platforms.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>6. Your Rights &amp; Data Deletion Requests</h2>
                        <p>
                            Whether you are located in India, Europe, the UAE, North America, or elsewhere, you may request access
                            to, correction of, or permanent deletion of any inquiry details you have submitted to Kasim Arts by
                            contacting us directly at <strong>info@kasimarts.com</strong>.
                        </p>
                    </section>

                    <section className="legal-section">
                        <h2>7. Updates to This Policy</h2>
                        <p>
                            We may occasionally update this Privacy Policy to reflect operational, legal, or regulatory changes.
                            The effective date at the top of this page indicates the most recent revision.
                        </p>
                    </section>

                    <div className="legal-contact-box">
                        <div>
                            <h3>Questions About Your Privacy?</h3>
                            <p>
                                Kasim Arts • A.29/1-A-2, K.P. Bahadur Shaheed, Pilikothi, Varanasi, UP 221001, India<br />
                                Email: <a href="mailto:info@kasimarts.com" className="legal-inline-link">info@kasimarts.com</a> &nbsp;|&nbsp;
                                Phone: <a href="tel:+919278181550" className="legal-inline-link">+91 92781 81550</a>
                            </p>
                        </div>
                        <Link to="/contact" className="btn-primary">
                            Contact Us
                        </Link>
                    </div>
                </article>

                <div className="legal-footer-nav">
                    <Link to="/">← Back to Home</Link>
                    <Link to="/terms">View Terms &amp; Conditions →</Link>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPolicy;
