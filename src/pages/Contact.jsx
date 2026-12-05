import React, { useEffect } from 'react';
import { FiMapPin, FiPhone, FiMail } from 'react-icons/fi';
import { useLanguage } from '../contexts/LanguageContext';
import ContactFormSection from '../components/sections/ContactFormSection';
import FAQSection from '../components/sections/FAQSection';
import './Contact.css';

const Contact = () => {
    const { t } = useLanguage();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <div className="contact-page">
            <div className="container">
                {/* Header */}
                <div className="contact-header text-center">
                    <span className="contact-eyebrow">Direct B2B Desk • Worldwide Exports</span>
                    <h1 className="page-title">{t('contact.title')}</h1>
                    <p className="page-desc">
                        {t('contact.desc')}
                    </p>
                </div>

                <div className="contact-layout">
                    {/* Inquiry Form (flush-aligned with right sidebar) */}
                    <div className="contact-form-wrapper-page">
                        <ContactFormSection variant="single" sourcePage="contact" embedded={true} />
                    </div>

                    {/* Sidebar / Info + Map */}
                    <div className="contact-sidebar">
                        <div className="info-card">
                            <span className="info-card-eyebrow">Varanasi Flagship • Since 1885</span>
                            <h3>{t('contact.hqTitle')}</h3>
                            <ul className="info-list">
                                <li>
                                    <span className="info-icon-badge">
                                        <FiMapPin />
                                    </span>
                                    <div className="info-text-block">
                                        <span className="info-field-label">Address</span>
                                        <strong>{t('contact.hqName')}</strong>
                                        <p>{t('contact.hqAddress')}</p>
                                    </div>
                                </li>
                                <li>
                                    <span className="info-icon-badge">
                                        <FiPhone />
                                    </span>
                                    <div className="info-text-block">
                                        <span className="info-field-label">Direct Phone / WhatsApp</span>
                                        <a href="tel:+919278181550" className="info-link">+91 92781 81550</a>
                                    </div>
                                </li>
                                <li>
                                    <span className="info-icon-badge">
                                        <FiMail />
                                    </span>
                                    <div className="info-text-block">
                                        <span className="info-field-label">B2B Email</span>
                                        <a href="mailto:info@kasimarts.com" className="info-link">info@kasimarts.com</a>
                                    </div>
                                </li>
                            </ul>
                        </div>

                        <div className="map-placeholder">
                            <iframe
                                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d14421.13788289445!2d83.0035541!3d25.3528246!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x398e2db76435c43d%3A0x66c841a05256e633!2sPilikothi%2C%20Varanasi%2C%20Uttar%20Pradesh!5e0!3m2!1sen!2sin!4v1709971234567!5m2!1sen!2sin"
                                width="100%"
                                height="100%"
                                style={{ border: 0 }}
                                allowFullScreen=""
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                title="Varanasi Location"
                            ></iframe>
                            <p className="map-label">{t('contact.mapLabel')}</p>
                        </div>
                    </div>
                </div>

                {/* Dynamic FAQs */}
                <FAQSection compact={true} />
            </div>
        </div>
    );
};

export default Contact;
