import React, { useEffect, useMemo, useState } from 'react';
import { FiChevronDown } from 'react-icons/fi';
import { supabase } from '../../lib/supabaseClient';
import './FAQSection.css';

const FAQSection = ({ compact = false }) => {
    const [faqs, setFaqs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openId, setOpenId] = useState(null);
    const [activeCategory, setActiveCategory] = useState('All');

    useEffect(() => {
        let mounted = true;
        const loadFaqs = async () => {
            try {
                const { data, error } = await supabase
                    .from('faqs')
                    .select('id, question, answer, category, display_order')
                    .eq('is_active', true)
                    .order('display_order', { ascending: true })
                    .order('id', { ascending: true });

                if (!error && mounted && Array.isArray(data)) {
                    setFaqs(data);
                    if (data.length > 0) {
                        setOpenId(data[0].id);
                    }
                }
            } catch (err) {
                console.error('Failed to load FAQs:', err);
            } finally {
                if (mounted) setLoading(false);
            }
        };

        loadFaqs();
        return () => {
            mounted = false;
        };
    }, []);

    const categories = useMemo(() => {
        const set = new Set(faqs.map((item) => item.category).filter(Boolean));
        return ['All', ...Array.from(set)];
    }, [faqs]);

    const visibleFaqs = useMemo(() => {
        if (activeCategory === 'All') return faqs;
        return faqs.filter((item) => item.category === activeCategory);
    }, [faqs, activeCategory]);

    if (!loading && faqs.length === 0) {
        return null;
    }

    return (
        <section className={`faq-section ${compact ? 'faq-section-compact' : ''}`}>
            <div className="container">
                <div className="faq-header text-center">
                    <span className="faq-eyebrow">Questions & Answers</span>
                    <h2 className="faq-title">Frequently Asked Questions</h2>
                    <p className="faq-subtitle">
                        Key details on B2B wholesale orders, bespoke Banarasi weaving, and global export logistics.
                    </p>
                </div>

                {categories.length > 2 && (
                    <div className="faq-category-bar">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                className={`faq-cat-pill ${activeCategory === cat ? 'active' : ''}`}
                                onClick={() => setActiveCategory(cat)}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                )}

                {loading ? (
                    <div className="faq-loading">Loading frequently asked questions...</div>
                ) : (
                    <div className="faq-list">
                        {visibleFaqs.map((item) => {
                            const isOpen = openId === item.id;
                            return (
                                <div
                                    key={item.id}
                                    className={`faq-item ${isOpen ? 'open' : ''}`}
                                >
                                    <button
                                        type="button"
                                        className="faq-question-btn"
                                        onClick={() => setOpenId(isOpen ? null : item.id)}
                                        aria-expanded={isOpen}
                                    >
                                        <div className="faq-question-wrap">
                                            {item.category && (
                                                <span className="faq-item-tag">{item.category}</span>
                                            )}
                                            <span className="faq-question-text">{item.question}</span>
                                        </div>
                                        <FiChevronDown className={`faq-chevron ${isOpen ? 'rotated' : ''}`} />
                                    </button>
                                    {isOpen && (
                                        <div className="faq-answer">
                                            <p>{item.answer}</p>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
};

export default FAQSection;
