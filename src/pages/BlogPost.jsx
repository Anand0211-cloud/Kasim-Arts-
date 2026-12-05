import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCalendar, FiClock, FiShare2, FiCheck } from 'react-icons/fi';
import { supabase } from '../lib/supabaseClient';
import defaultCover from '../assets/heritage-hero-new.webp';
import './Blog.css';

function formatDate(dateString) {
    if (!dateString) return '';
    try {
        return new Intl.DateTimeFormat('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(new Date(dateString));
    } catch {
        return '';
    }
}

function renderFormattedContent(content) {
    if (!content) return null;
    const blocks = content.split(/\n\s*\n/);
    return blocks.map((block, index) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith('### ')) {
            return <h3 key={index}>{trimmed.slice(4)}</h3>;
        }
        if (trimmed.startsWith('## ')) {
            return <h2 key={index}>{trimmed.slice(3)}</h2>;
        }

        const lines = trimmed.split('\n');
        if (lines.every((l) => l.trim().startsWith('- ') || l.trim().startsWith('* '))) {
            return (
                <ul key={index} className="blog-article-list">
                    {lines.map((line, i) => (
                        <li key={i}>{line.trim().slice(2)}</li>
                    ))}
                </ul>
            );
        }

        return <p key={index}>{trimmed}</p>;
    });
}

const BlogPost = () => {
    const { slug } = useParams();
    const [post, setPost] = useState(null);
    const [related, setRelated] = useState([]);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        window.scrollTo(0, 0);
        let mounted = true;

        const loadArticle = async () => {
            setLoading(true);
            try {
                const { data, error } = await supabase
                    .from('blogs')
                    .select('*')
                    .eq('slug', slug)
                    .eq('is_published', true)
                    .maybeSingle();

                if (!error && mounted) {
                    setPost(data || null);
                    if (data?.title) {
                        document.title = `${data.title} | Kasim Arts`;
                    }
                }

                const { data: recentData } = await supabase
                    .from('blogs')
                    .select('id, title, slug, category, published_at, cover_image')
                    .eq('is_published', true)
                    .neq('slug', slug)
                    .order('published_at', { ascending: false })
                    .limit(3);

                if (mounted && Array.isArray(recentData)) {
                    setRelated(recentData);
                }
            } catch (err) {
                console.error('Failed to load blog post:', err);
            } finally {
                if (mounted) setLoading(false);
            }
        };

        loadArticle();
        return () => {
            mounted = false;
        };
    }, [slug]);

    const handleShare = async () => {
        const shareUrl = window.location.href;
        if (navigator.share && post) {
            try {
                await navigator.share({ title: post.title, text: post.excerpt || '', url: shareUrl });
                return;
            } catch {
                // fallback to copy
            }
        }
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            // ignore
        }
    };

    if (loading) {
        return (
            <div className="blog-page">
                <div className="container">
                    <div className="blog-state-box">Loading article...</div>
                </div>
            </div>
        );
    }

    if (!post) {
        return (
            <div className="blog-page">
                <div className="container">
                    <div className="blog-state-box">
                        <h2>Article Not Found</h2>
                        <p>This story may have been unpublished or moved.</p>
                        <Link to="/blog" className="btn-primary" style={{ marginTop: '1.25rem' }}>
                            Back to Blog
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="blog-post-page">
            <div className="container blog-post-container">
                <Link to="/blog" className="blog-back-link">
                    <FiArrowLeft /> Back to All Articles
                </Link>

                <header className="blog-post-header">
                    <Link
                        to={`/blog?category=${encodeURIComponent(post.category || 'Heritage')}`}
                        className="blog-post-category"
                    >
                        {post.category}
                    </Link>
                    <h1 className="blog-post-title">{post.title}</h1>
                    {post.excerpt && <p className="blog-post-lead">{post.excerpt}</p>}

                    <div className="blog-post-meta-bar">
                        <div className="blog-meta-row">
                            <span className="blog-author">By {post.author || 'Kasim Arts Editorial'}</span>
                            <span>
                                <FiCalendar /> {formatDate(post.published_at)}
                            </span>
                            <span>
                                <FiClock /> {post.read_time_minutes || 4} min read
                            </span>
                        </div>
                        <button type="button" className="blog-share-btn" onClick={handleShare}>
                            {copied ? <FiCheck /> : <FiShare2 />}
                            <span>{copied ? 'Link Copied' : 'Share'}</span>
                        </button>
                    </div>
                </header>

                <div className="blog-post-cover">
                    <img
                        src={post.cover_image || defaultCover}
                        alt={post.title}
                        onError={(e) => {
                            e.currentTarget.src = defaultCover;
                        }}
                    />
                </div>

                <article className="blog-post-content">
                    {renderFormattedContent(post.content)}
                </article>

                <div className="blog-post-cta">
                    <div>
                        <h3>Interested in Wholesale Banarasi Textiles?</h3>
                        <p>Connect directly with our Varanasi production desk for custom weaves, swatches, and B2B pricing.</p>
                    </div>
                    <Link to="/contact" className="btn-primary">
                        Request B2B Inquiry
                    </Link>
                </div>

                {related.length > 0 && (
                    <section className="blog-related-section">
                        <h3>More from the Kasim Journal</h3>
                        <div className="blog-related-grid">
                            {related.map((item) => (
                                <Link key={item.id} to={`/blog/${item.slug}`} className="blog-related-card">
                                    <span className="blog-related-cat">{item.category}</span>
                                    <h4>{item.title}</h4>
                                    <span className="blog-related-date">{formatDate(item.published_at)}</span>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
};

export default BlogPost;
