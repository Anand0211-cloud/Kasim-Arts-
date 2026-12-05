import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiAlertCircle, FiMail, FiSend } from 'react-icons/fi';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabaseClient';
import '../../pages/Contact.css';

const INITIAL_FORM = {
    name: '',
    company: '',
    country: '',
    email: '',
    phone: '',
    inquiryType: '',
    message: ''
};

const ContactFormSection = ({
    title,
    showHeader = false,
    variant = 'split',
    sourcePage = 'contact',
    embedded = false
}) => {
    const { t, language } = useLanguage();
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [submittedData, setSubmittedData] = useState(null);

    const handleChange = (e) => {
        const { id, value, type, name } = e.target;
        const key = type === 'radio' ? name : id;
        setFormData((prev) => ({
            ...prev,
            [key]: value
        }));
    };

    const buildMailtoLink = (data) => {
        const subject = `New Inquiry from Website: ${data.inquiryType || 'General'}`;
        const body = `
Name: ${data.name}
Company: ${data.company}
Country: ${data.country}
Email: ${data.email}
Phone: ${data.phone}
Inquiry Type: ${data.inquiryType}

Message:
${data.message}
        `.trim();
        const isEuropean = ['fr', 'es', 'pt', 'de', 'ru', 'tr'].includes(language);
        const recipient = isEuropean ? 'sunay.eu@Kasimarts.com' : 'kasimartsworld@gmail.com';
        return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setSubmitError('');

        try {
            const payload = {
                name: formData.name.trim(),
                company: formData.company.trim() || null,
                country: formData.country.trim() || null,
                email: formData.email.trim(),
                phone: formData.phone.trim() || null,
                inquiry_type: formData.inquiryType || 'general',
                message: formData.message.trim(),
                source_page: sourcePage,
                language: language || 'en'
            };

            const { error } = await supabase
                .from('contact_submissions')
                .insert([payload]);

            if (error) {
                throw error;
            }

            setSubmittedData({ ...formData });
            setFormData(INITIAL_FORM);
        } catch (err) {
            console.error('Contact form submission failed:', err);
            setSubmitError(
                'We could not submit your inquiry online right now. Please try again or reach us directly at info@kasimarts.com.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    const inquiryOptions = [
        { value: 'wholesale', label: t('home.contactForm.types.wholesale') },
        { value: 'custom', label: t('home.contactForm.types.custom') },
        { value: 'partnership', label: t('home.contactForm.types.partnership') }
    ];

    const formCard = (
        <div className={`contact-form-wrapper ${embedded ? 'embedded-card' : ''}`}>
            {embedded && !submittedData && (
                <div className="form-card-header">
                    <span className="form-card-eyebrow">{t('home.contactForm.subTitle')}</span>
                    <h2 className="form-card-title">{t('home.contactForm.title')}</h2>
                </div>
            )}

            {submittedData ? (
                <div className="form-success-card" role="status">
                    <FiCheckCircle className="form-success-icon" />
                    <h3>Thank You, {submittedData.name}</h3>
                    <p>
                        Your inquiry has been received and logged with our Varanasi B2B desk.
                        Our team will respond to <strong>{submittedData.email}</strong> shortly.
                    </p>
                    <div className="form-success-actions">
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => setSubmittedData(null)}
                        >
                            Send Another Inquiry
                        </button>
                        <a
                            href={buildMailtoLink(submittedData)}
                            className="btn-outline form-mailto-fallback"
                        >
                            <FiMail /> Also Send via Email App
                        </a>
                    </div>
                </div>
            ) : (
                <form className={`contact-form ${variant === 'split' ? 'split-layout' : 'single-layout'}`} onSubmit={handleSubmit}>
                    {submitError && (
                        <div className="form-error-banner" role="alert">
                            <FiAlertCircle />
                            <span>{submitError}</span>
                        </div>
                    )}

                    {variant === 'split' ? (
                        <>
                            <div className="form-left-column">
                                <div className="form-group">
                                    <label htmlFor="name">
                                        {t('home.contactForm.labelName')} <span className="req-star">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        id="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.namePlaceholder')}
                                        className="form-control"
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="company">{t('home.contactForm.labelCompany')}</label>
                                    <input
                                        type="text"
                                        id="company"
                                        value={formData.company}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.companyPlaceholder')}
                                        className="form-control"
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="country">{t('home.contactForm.labelCountry')}</label>
                                    <input
                                        type="text"
                                        id="country"
                                        value={formData.country}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.labelCountry')}
                                        className="form-control"
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="email">
                                        {t('home.contactForm.labelEmail')} <span className="req-star">*</span>
                                    </label>
                                    <input
                                        type="email"
                                        id="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.emailPlaceholder')}
                                        className="form-control"
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="phone">{t('home.contactForm.labelPhone')}</label>
                                    <input
                                        type="tel"
                                        id="phone"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.phonePlaceholder')}
                                        className="form-control"
                                    />
                                </div>
                            </div>

                            <div className="form-right-column">
                                <div className="form-group">
                                    <label>{t('home.contactForm.labelInquiry')}</label>
                                    <div className="radio-pill-group">
                                        {inquiryOptions.map((opt) => (
                                            <label
                                                key={opt.value}
                                                className={`radio-pill ${formData.inquiryType === opt.value ? 'selected' : ''}`}
                                            >
                                                <input
                                                    type="radio"
                                                    name="inquiryType"
                                                    value={opt.value}
                                                    checked={formData.inquiryType === opt.value}
                                                    onChange={handleChange}
                                                />
                                                <span className="radio-dot" aria-hidden="true" />
                                                <span>{opt.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <div className="form-group form-group-grow">
                                    <label htmlFor="message">
                                        {t('home.contactForm.labelMessage')} <span className="req-star">*</span>
                                    </label>
                                    <textarea
                                        id="message"
                                        rows="6"
                                        value={formData.message}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.messagePlaceholder')}
                                        className="form-control form-textarea-grow"
                                        required
                                    />
                                </div>
                                <button type="submit" className="btn-primary full-width form-submit-btn" disabled={submitting}>
                                    <FiSend />
                                    <span>{submitting ? 'Submitting Inquiry...' : t('home.contactForm.submitBtn')}</span>
                                </button>
                                <p className="form-note">
                                    {t('home.contactForm.agreement')} <Link to="/privacy">{t('footer.legal.privacy')}</Link>.
                                </p>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="name">
                                        {t('home.contactForm.labelName')} <span className="req-star">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        id="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.namePlaceholder')}
                                        className="form-control"
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="company">{t('home.contactForm.labelCompany')}</label>
                                    <input
                                        type="text"
                                        id="company"
                                        value={formData.company}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.companyPlaceholder')}
                                        className="form-control"
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="country">{t('home.contactForm.labelCountry')}</label>
                                    <input
                                        type="text"
                                        id="country"
                                        value={formData.country}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.labelCountry')}
                                        className="form-control"
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="email">
                                        {t('home.contactForm.labelEmail')} <span className="req-star">*</span>
                                    </label>
                                    <input
                                        type="email"
                                        id="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder={t('home.contactForm.emailPlaceholder')}
                                        className="form-control"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="phone">{t('home.contactForm.labelPhone')}</label>
                                <input
                                    type="tel"
                                    id="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder={t('home.contactForm.phonePlaceholder')}
                                    className="form-control"
                                />
                            </div>

                            <div className="form-group">
                                <label>{t('home.contactForm.labelInquiry')}</label>
                                <div className="radio-pill-group">
                                    {inquiryOptions.map((opt) => (
                                        <label
                                            key={opt.value}
                                            className={`radio-pill ${formData.inquiryType === opt.value ? 'selected' : ''}`}
                                        >
                                            <input
                                                type="radio"
                                                name="inquiryType"
                                                value={opt.value}
                                                checked={formData.inquiryType === opt.value}
                                                onChange={handleChange}
                                            />
                                            <span className="radio-dot" aria-hidden="true" />
                                            <span>{opt.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="message">
                                    {t('home.contactForm.labelMessage')} <span className="req-star">*</span>
                                </label>
                                <textarea
                                    id="message"
                                    rows="5"
                                    value={formData.message}
                                    onChange={handleChange}
                                    placeholder={t('home.contactForm.messagePlaceholder')}
                                    className="form-control"
                                    required
                                />
                            </div>

                            <button type="submit" className="btn-primary full-width form-submit-btn" disabled={submitting}>
                                <FiSend />
                                <span>{submitting ? 'Submitting Inquiry...' : t('home.contactForm.submitBtn')}</span>
                            </button>
                            <p className="form-note">
                                {t('home.contactForm.agreement')} <Link to="/privacy">{t('footer.legal.privacy')}</Link>.
                            </p>
                        </>
                    )}
                </form>
            )}
        </div>
    );

    if (embedded) {
        return formCard;
    }

    return (
        <section className="contact-section-component">
            <div className="container">
                {showHeader && (
                    <div className="section-header text-center contact-home-header">
                        <span className="form-card-eyebrow">{t('home.contactForm.subTitle')}</span>
                        <h2 className="section-title">{title || t('home.contactForm.title')}</h2>
                        <p className="section-desc">
                            {t('home.contactForm.sectionDesc')}
                        </p>
                    </div>
                )}

                <div className="contact-form-standalone-container">
                    {formCard}
                </div>
            </div>
        </section>
    );
};

export default ContactFormSection;
