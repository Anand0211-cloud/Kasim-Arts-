import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    FiClock,
    FiCalendar,
    FiArrowRight,
    FiSearch,
    FiTag,
    FiX,
    FiBookOpen,
    FiChevronRight
} from 'react-icons/fi';
import { supabase } from '../lib/supabaseClient';
import defaultCover from '../assets/heritage-hero-new.webp';
import './Blog.css';

function formatDate(dateString) {
    if (!dateString) return '';
    try {
        return new Intl.DateTimeFormat('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        }).format(new Date(dateString));
    } catch {
        return '';
    }
}

const Blog = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialCategory = searchParams.get('category') || 'All';

    const [posts, setPosts] = useState([]);
    const [dbCategories, setDbCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeCategory, setActiveCategory] = useState(initialCategory);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        const paramCat = searchParams.get('category') || 'All';
        setActiveCategory(paramCat);
    }, [searchParams]);

    useEffect(() => {
        window.scrollTo(0, 0);
        document.title = 'Journal & Insights | Kasim Arts';

        let mounted = true;
        const loadBlogData = async () => {
            try {
                const [postsRes, catsRes] = await Promise.all([
                    supabase
                        .from('blogs')
                        .select('id, title, slug, excerpt, cover_image, category, author, read_time_minutes, published_at')
                        .eq('is_published', true)
                        .order('published_at', { ascending: false }),
                    supabase
                        .from('blog_categories')
                        .select('id, name, slug, display_order')
                        .order('display_order', { ascending: true })
                        .order('name', { ascending: true })
                ]);

                if (mounted) {
                    if (!postsRes.error && Array.isArray(postsRes.data)) {
                        setPosts(postsRes.data);
                    }
                    if (!catsRes.error && Array.isArray(catsRes.data)) {
                        setDbCategories(catsRes.data);
                    }
                }
            } catch (err) {
                console.error('Failed to fetch blog data:', err);
            } finally {
                if (mounted) setLoading(false);
            }
        };

        loadBlogData();
        return () => {
            mounted = false;
        };
    }, []);

    // Build sidebar categories merging DB categories + any post categories with exact counts
    const categoryItems = useMemo(() => {
        const counts = new Map();
        posts.forEach((p) => {
            const name = (p.category || '').trim();
            if (name) {
                counts.set(name, (counts.get(name) || 0) + 1);
            }
        });

        const seen = new Set();
        const ordered = [];

        dbCategories.forEach((c) => {
            const name = (c.name || '').trim();
            if (name && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                ordered.push({ name, count: counts.get(name) || 0 });
            }
        });

        counts.forEach((count, name) => {
            if (!seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                ordered.push({ name, count });
            }
        });

        return ordered;
    }, [dbCategories, posts]);

    const handleSelectCategory = (catName) => {
        setActiveCategory(catName);
        if (catName === 'All') {
            setSearchParams({});
        } else {
            setSearchParams({ category: catName });
        }
    };

    const filteredPosts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return posts.filter((post) => {
            const matchCat =
                activeCategory === 'All' ||
                (post.category || '').toLowerCase() === activeCategory.toLowerCase();
            const matchSearch =
                !q ||
                post.title?.toLowerCase().includes(q) ||
                post.excerpt?.toLowerCase().includes(q) ||
                post.category?.toLowerCase().includes(q) ||
                post.author?.toLowerCase().includes(q);
            return matchCat && matchSearch;
        });
    }, [posts, activeCategory, searchQuery]);

    const featuredPost = filteredPosts[0] || null;
    const gridPosts = filteredPosts.slice(1);
    const recentPosts = posts.slice(0, 4);
    const hasActiveFilter = activeCategory !== 'All' || searchQuery.trim().length > 0;

    return (
        <div className="blog-page">
            <div className="container">
                {/* Editorial Hero Header */}
                <header className="blog-hero">
                    <div className="blog-hero-inner text-center">
                        <span className="blog-eyebrow">The Kasim Journal • Since 1885</span>
                        <h1 className="blog-page-title">Stories of Silk, Zari & Craft</h1>
                        <p className="blog-page-desc">
                            Insights from our Varanasi looms, B2B textile sourcing guides, and heritage chronicles from four generations of master Karigars.
                        </p>
                        {!loading && (
                            <div className="blog-hero-stats">
                                <span><FiBookOpen /> {posts.length} Published {posts.length === 1 ? 'Story' : 'Stories'}</span>
                                <span className="hero-stat-dot">•</span>
                                <span><FiTag /> {categoryItems.length} Editorial Categories</span>
                            </div>
                        )}
                    </div>
                </header>

                {/* Mobile Quick Category Strip */}
                <div className="blog-mobile-cat-strip" aria-label="Blog Categories">
                    <button
                        type="button"
                        className={`blog-cat-pill ${activeCategory === 'All' ? 'active' : ''}`}
                        onClick={() => handleSelectCategory('All')}
                    >
                        All ({posts.length})
                    </button>
                    {categoryItems.map((cat) => (
                        <button
                            key={cat.name}
                            type="button"
                            className={`blog-cat-pill ${activeCategory.toLowerCase() === cat.name.toLowerCase() ? 'active' : ''}`}
                            onClick={() => handleSelectCategory(cat.name)}
                        >
                            {cat.name} ({cat.count})
                        </button>
                    ))}
                </div>

                {/* Main Editorial Grid + Sticky Category Sidebar */}
                <div className="blog-editorial-layout">
                    {/* Left Sticky Sidebar */}
                    <aside className="blog-sidebar">
                        {/* Search Widget */}
                        <div className="sidebar-widget">
                            <h3 className="sidebar-heading">Search Journal</h3>
                            <div className="blog-search-box">
                                <FiSearch className="blog-search-icon" />
                                <input
                                    type="search"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search stories, fabrics..."
                                    aria-label="Search blog articles"
                                />
                            </div>
                        </div>

                        {/* Categories Sidebar Widget */}
                        <div className="sidebar-widget">
                            <h3 className="sidebar-heading">Categories</h3>
                            <ul className="sidebar-category-list">
                                <li>
                                    <button
                                        type="button"
                                        className={`sidebar-cat-item ${activeCategory === 'All' ? 'active' : ''}`}
                                        onClick={() => handleSelectCategory('All')}
                                    >
                                        <span className="sidebar-cat-left">
                                            <FiChevronRight className="cat-arrow" />
                                            <span>All Stories</span>
                                        </span>
                                        <span className="sidebar-cat-count">{posts.length}</span>
                                    </button>
                                </li>
                                {categoryItems.map((cat) => {
                                    const isActive = activeCategory.toLowerCase() === cat.name.toLowerCase();
                                    return (
                                        <li key={cat.name}>
                                            <button
                                                type="button"
                                                className={`sidebar-cat-item ${isActive ? 'active' : ''}`}
                                                onClick={() => handleSelectCategory(cat.name)}
                                            >
                                                <span className="sidebar-cat-left">
                                                    <FiChevronRight className="cat-arrow" />
                                                    <span>{cat.name}</span>
                                                </span>
                                                <span className="sidebar-cat-count">{cat.count}</span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>

                        {/* Latest Stories Mini Widget */}
                        {recentPosts.length > 0 && (
                            <div className="sidebar-widget">
                                <h3 className="sidebar-heading">Latest Stories</h3>
                                <div className="sidebar-recent-list">
                                    {recentPosts.map((item) => (
                                        <Link
                                            key={item.id}
                                            to={`/blog/${item.slug}`}
                                            className="sidebar-recent-item"
                                        >
                                            <img
                                                src={item.cover_image || defaultCover}
                                                alt={item.title}
                                                onError={(e) => {
                                                    e.currentTarget.src = defaultCover;
                                                }}
                                            />
                                            <div className="sidebar-recent-meta">
                                                <h4>{item.title}</h4>
                                                <span>{formatDate(item.published_at)}</span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* B2B Atelier Card */}
                        <div className="sidebar-cta-widget">
                            <span className="sidebar-cta-tag">Varanasi B2B Desk</span>
                            <h3>Sourcing Pure Banarasi Textiles?</h3>
                            <p>Request curated fabric swatch books, wholesale pricing, or custom weaving.</p>
                            <Link to="/contact" className="btn-primary sidebar-cta-btn">
                                Request Swatches
                            </Link>
                        </div>
                    </aside>

                    {/* Main Content Area */}
                    <div className="blog-main-column">
                        {hasActiveFilter && (
                            <div className="blog-active-filter-bar">
                                <span>
                                    Showing <strong>{filteredPosts.length}</strong>{' '}
                                    {filteredPosts.length === 1 ? 'article' : 'articles'}
                                    {activeCategory !== 'All' && (
                                        <> in <strong>{activeCategory}</strong></>
                                    )}
                                    {searchQuery.trim() && (
                                        <> matching &ldquo;{searchQuery.trim()}&rdquo;</>
                                    )}
                                </span>
                                <button
                                    type="button"
                                    className="blog-clear-filter-btn"
                                    onClick={() => {
                                        setSearchQuery('');
                                        handleSelectCategory('All');
                                    }}
                                >
                                    <FiX /> Clear Filter
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <div className="blog-state-box">Loading articles from the Kasim Journal...</div>
                        ) : filteredPosts.length === 0 ? (
                            <div className="blog-state-box">
                                <h3>No Articles in This View</h3>
                                <p>
                                    {activeCategory !== 'All'
                                        ? `There are no published stories under "${activeCategory}" yet.`
                                        : 'Try a different search keyword or explore all categories.'}
                                </p>
                                {hasActiveFilter && (
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        style={{ marginTop: '1.25rem' }}
                                        onClick={() => {
                                            setSearchQuery('');
                                            handleSelectCategory('All');
                                        }}
                                    >
                                        View All Stories
                                    </button>
                                )}
                            </div>
                        ) : (
                            <>
                                {/* Lead Featured Story */}
                                {featuredPost && (
                                    <article className="blog-featured-card">
                                        <Link to={`/blog/${featuredPost.slug}`} className="blog-featured-media">
                                            <img
                                                src={featuredPost.cover_image || defaultCover}
                                                alt={featuredPost.title}
                                                onError={(e) => {
                                                    e.currentTarget.src = defaultCover;
                                                }}
                                            />
                                            <span className="blog-badge">{featuredPost.category}</span>
                                        </Link>
                                        <div className="blog-featured-body">
                                            <div className="blog-meta-row">
                                                <span className="featured-label">Featured</span>
                                                <span>
                                                    <FiCalendar /> {formatDate(featuredPost.published_at)}
                                                </span>
                                                <span>
                                                    <FiClock /> {featuredPost.read_time_minutes || 4} min read
                                                </span>
                                            </div>
                                            <h2 className="blog-featured-title">
                                                <Link to={`/blog/${featuredPost.slug}`}>{featuredPost.title}</Link>
                                            </h2>
                                            {featuredPost.excerpt && (
                                                <p className="blog-featured-excerpt">{featuredPost.excerpt}</p>
                                            )}
                                            <div className="blog-featured-footer">
                                                <span className="blog-author">
                                                    By {featuredPost.author || 'Kasim Arts Editorial'}
                                                </span>
                                                <Link to={`/blog/${featuredPost.slug}`} className="blog-read-link">
                                                    Read Full Story <FiArrowRight />
                                                </Link>
                                            </div>
                                        </div>
                                    </article>
                                )}

                                {/* Remaining Articles 2-Column Editorial Grid */}
                                {gridPosts.length > 0 && (
                                    <div className="blog-grid">
                                        {gridPosts.map((post) => (
                                            <article key={post.id} className="blog-card">
                                                <Link to={`/blog/${post.slug}`} className="blog-card-media">
                                                    <img
                                                        src={post.cover_image || defaultCover}
                                                        alt={post.title}
                                                        onError={(e) => {
                                                            e.currentTarget.src = defaultCover;
                                                        }}
                                                    />
                                                    <span className="blog-badge">{post.category}</span>
                                                </Link>
                                                <div className="blog-card-body">
                                                    <div className="blog-meta-row">
                                                        <span>
                                                            <FiCalendar /> {formatDate(post.published_at)}
                                                        </span>
                                                        <span>
                                                            <FiClock /> {post.read_time_minutes || 4} min read
                                                        </span>
                                                    </div>
                                                    <h3 className="blog-card-title">
                                                        <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                                                    </h3>
                                                    {post.excerpt && (
                                                        <p className="blog-card-excerpt">{post.excerpt}</p>
                                                    )}
                                                    <div className="blog-card-footer">
                                                        <span className="blog-author">
                                                            {post.author || 'Kasim Arts Editorial'}
                                                        </span>
                                                        <Link to={`/blog/${post.slug}`} className="blog-read-link">
                                                            Read <FiArrowRight />
                                                        </Link>
                                                    </div>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Blog;
