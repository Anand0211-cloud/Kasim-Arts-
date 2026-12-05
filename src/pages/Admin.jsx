import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    FiLock,
    FiUser,
    FiEye,
    FiEyeOff,
    FiLogOut,
    FiSun,
    FiMoon,
    FiRefreshCw,
    FiInbox,
    FiFileText,
    FiHelpCircle,
    FiGrid,
    FiPlus,
    FiEdit2,
    FiTrash2,
    FiExternalLink,
    FiMail,
    FiPhone,
    FiMapPin,
    FiGlobe,
    FiSearch,
    FiCheck,
    FiX,
    FiUpload,
    FiArrowUp,
    FiArrowDown,
    FiMenu,
    FiClock,
    FiMonitor,
    FiSmartphone,
    FiTablet,
    FiMessageSquare,
    FiTag,
    FiInstagram
} from 'react-icons/fi';
import { supabase } from '../lib/supabaseClient';
import { parseInstagramUrl, INSTAGRAM_PROFILE_URL } from '../utils/instagram';
import { useTheme } from '../contexts/ThemeContext';
import logo from '../assets/Logo.webp';
import './Admin.css';

const ADMIN_EMAIL_DOMAIN = 'admin.kasimarts.com';

const DEFAULT_BLOG_CATEGORIES = ['Heritage', 'B2B Guide', 'Craftsmanship', 'Collections', 'Exports', 'News'];
const FAQ_CATEGORIES = [
    'General',
    'Wholesale & MOQ',
    'Custom Manufacturing',
    'Global Shipping',
    'Quality & Craft',
    'Samples & Orders',
    'Production Timeline'
];

const EMPTY_BLOG = {
    id: null,
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    cover_image: '',
    category: 'Heritage',
    author: 'Kasim Arts Editorial',
    read_time_minutes: 4,
    is_published: true
};

const EMPTY_FAQ = {
    id: null,
    question: '',
    answer: '',
    category: 'General',
    display_order: 1,
    is_active: true
};

const EMPTY_INSTA = {
    id: null,
    title: '',
    instagram_url: '',
    display_order: 1,
    is_active: true
};

function slugify(value) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

function estimateReadTime(text) {
    const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 180));
}

function formatDateTime(iso) {
    if (!iso) return '—';
    try {
        return new Intl.DateTimeFormat('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(new Date(iso));
    } catch {
        return iso;
    }
}

function formatRelativeTime(iso) {
    if (!iso) return '';
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return formatDateTime(iso);
}

function isAdminUser(user) {
    return user?.app_metadata?.role === 'admin';
}

function formatLocation(v) {
    // Deduplicate city/region/country (e.g., "Chandigarh, Chandigarh, India" -> "Chandigarh, India")
    const seen = new Set();
    const parts = [];
    for (const raw of [v.city, v.country]) {
        const val = (raw || '').trim();
        if (val && !seen.has(val.toLowerCase())) {
            seen.add(val.toLowerCase());
            parts.push(val);
        }
    }
    if (parts.length > 0) return parts.join(', ');
    if (v.region) return v.region;
    if (v.timezone) return v.timezone;
    return 'Unknown';
}

function formatFullLocation(v) {
    const seen = new Set();
    const parts = [];
    for (const raw of [v.city, v.region, v.country]) {
        const val = (raw || '').trim();
        if (val && !seen.has(val.toLowerCase())) {
            seen.add(val.toLowerCase());
            parts.push(val);
        }
    }
    return parts.join(', ') || v.timezone || 'Unknown location';
}

const Admin = () => {
    const { theme, toggleTheme } = useTheme();

    // Auth state
    const [authChecking, setAuthChecking] = useState(true);
    const [adminSession, setAdminSession] = useState(null);
    const [loginForm, setLoginForm] = useState({ username: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [loginLoading, setLoginLoading] = useState(false);
    const [loginError, setLoginError] = useState('');

    // Navigation & UI state
    const [activeTab, setActiveTab] = useState('overview');
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [toast, setToast] = useState(null);

    // Data state
    const [inquiries, setInquiries] = useState([]);
    const [blogs, setBlogs] = useState([]);
    const [blogCategories, setBlogCategories] = useState([]);
    const [faqs, setFaqs] = useState([]);
    const [instaPosts, setInstaPosts] = useState([]);
    const [visitors, setVisitors] = useState([]);
    const [visitorTotal, setVisitorTotal] = useState(0);

    // Inquiries filter & notes state
    const [inquiryStatusFilter, setInquiryStatusFilter] = useState('all');
    const [inquirySourceFilter, setInquirySourceFilter] = useState('all');
    const [inquirySearch, setInquirySearch] = useState('');
    const [selectedInquiryId, setSelectedInquiryId] = useState(null);
    const [notesDraft, setNotesDraft] = useState('');
    const [savingNotes, setSavingNotes] = useState(false);

    // Blog editor state
    const [blogFilter, setBlogFilter] = useState('all');
    const [blogCategoryFilter, setBlogCategoryFilter] = useState('all');
    const [blogSearch, setBlogSearch] = useState('');
    const [blogEditorOpen, setBlogEditorOpen] = useState(false);
    const [blogDraft, setBlogDraft] = useState(EMPTY_BLOG);
    const [slugEditedManually, setSlugEditedManually] = useState(false);
    const [savingBlog, setSavingBlog] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [inlineCategoryOpen, setInlineCategoryOpen] = useState(false);
    const [inlineCategoryName, setInlineCategoryName] = useState('');
    const [savingCategory, setSavingCategory] = useState(false);

    // FAQ editor state
    const [faqSearch, setFaqSearch] = useState('');
    const [faqEditorOpen, setFaqEditorOpen] = useState(false);
    const [faqDraft, setFaqDraft] = useState(EMPTY_FAQ);
    const [savingFaq, setSavingFaq] = useState(false);

    // Instagram Reels/Posts manager state
    const [instaEditorOpen, setInstaEditorOpen] = useState(false);
    const [instaDraft, setInstaDraft] = useState(EMPTY_INSTA);
    const [savingInsta, setSavingInsta] = useState(false);

    const notify = useCallback((message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => {
            setToast((current) => (current?.message === message ? null : current));
        }, 3200);
    }, []);

    useEffect(() => {
        document.title = 'Admin Portal | Kasim Arts';
    }, []);

    // Verify Supabase Auth session on mount & listen to changes
    useEffect(() => {
        let mounted = true;

        const initAuth = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (!mounted) return;
                if (session && isAdminUser(session.user)) {
                    setAdminSession(session);
                } else {
                    setAdminSession(null);
                }
            } finally {
                if (mounted) setAuthChecking(false);
            }
        };

        initAuth();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            if (!mounted) return;
            if (session && isAdminUser(session.user)) {
                setAdminSession(session);
            } else {
                setAdminSession(null);
            }
        });

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, []);

    // Load all admin datasets
    const loadAllData = useCallback(async (showSpinner = false) => {
        if (showSpinner) setRefreshing(true);
        try {
            const [inqRes, blogRes, catRes, faqRes, instaRes, visRes] = await Promise.all([
                supabase
                    .from('contact_submissions')
                    .select('*')
                    .order('created_at', { ascending: false })
                    .limit(200),
                supabase
                    .from('blogs')
                    .select('*')
                    .order('published_at', { ascending: false }),
                supabase
                    .from('blog_categories')
                    .select('*')
                    .order('display_order', { ascending: true })
                    .order('name', { ascending: true }),
                supabase
                    .from('faqs')
                    .select('*')
                    .order('display_order', { ascending: true })
                    .order('id', { ascending: true }),
                supabase
                    .from('instagram_posts')
                    .select('*')
                    .order('display_order', { ascending: true })
                    .order('id', { ascending: false }),
                supabase
                    .from('visitor_logs')
                    .select('*', { count: 'exact' })
                    .order('created_at', { ascending: false })
                    .limit(25)
            ]);

            if (!inqRes.error && Array.isArray(inqRes.data)) setInquiries(inqRes.data);
            if (!blogRes.error && Array.isArray(blogRes.data)) setBlogs(blogRes.data);
            if (!catRes.error && Array.isArray(catRes.data)) setBlogCategories(catRes.data);
            if (!faqRes.error && Array.isArray(faqRes.data)) setFaqs(faqRes.data);
            if (!instaRes.error && Array.isArray(instaRes.data)) setInstaPosts(instaRes.data);
            if (!visRes.error) {
                setVisitors(Array.isArray(visRes.data) ? visRes.data : []);
                setVisitorTotal(typeof visRes.count === 'number' ? visRes.count : (visRes.data?.length || 0));
            }
        } catch (err) {
            console.error('Admin data load failed:', err);
            notify('Failed to refresh dashboard data.', 'error');
        } finally {
            setRefreshing(false);
        }
    }, [notify]);

    useEffect(() => {
        if (adminSession) {
            loadAllData(true);
        }
    }, [adminSession, loadAllData]);

    // Sync selected inquiry notes draft
    const selectedInquiry = useMemo(
        () => inquiries.find((i) => i.id === selectedInquiryId) || null,
        [inquiries, selectedInquiryId]
    );

    useEffect(() => {
        setNotesDraft(selectedInquiry?.admin_notes || '');
    }, [selectedInquiry]);

    // Auth handlers
    const handleLogin = async (e) => {
        e.preventDefault();
        setLoginError('');
        setLoginLoading(true);

        try {
            const rawIdentifier = loginForm.username.trim().toLowerCase();
            if (!rawIdentifier || !loginForm.password) {
                setLoginError('Please enter both username and password.');
                return;
            }

            const email = rawIdentifier.includes('@')
                ? rawIdentifier
                : `${rawIdentifier}@${ADMIN_EMAIL_DOMAIN}`;

            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password: loginForm.password
            });

            if (error) {
                setLoginError('Invalid admin username or password.');
                return;
            }

            if (!isAdminUser(data.user)) {
                await supabase.auth.signOut();
                setLoginError('This account does not have administrator privileges.');
                return;
            }

            setAdminSession(data.session);
            setLoginForm({ username: '', password: '' });
            notify('Welcome back to Kasim Arts Admin.');
        } catch {
            setLoginError('Unable to reach authentication service. Please try again.');
        } finally {
            setLoginLoading(false);
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        setAdminSession(null);
        setInquiries([]);
        setBlogs([]);
        setBlogCategories([]);
        setFaqs([]);
        setInstaPosts([]);
        setVisitors([]);
    };

    // =========================================================================
    // Inquiry Handlers
    // =========================================================================
    const unreadCount = useMemo(
        () => inquiries.filter((i) => i.status === 'new').length,
        [inquiries]
    );

    const filteredInquiries = useMemo(() => {
        const q = inquirySearch.trim().toLowerCase();
        return inquiries.filter((item) => {
            const statusOk = inquiryStatusFilter === 'all' || item.status === inquiryStatusFilter;
            const sourceOk = inquirySourceFilter === 'all' || item.source_page === inquirySourceFilter;
            const searchOk =
                !q ||
                item.name?.toLowerCase().includes(q) ||
                item.email?.toLowerCase().includes(q) ||
                item.company?.toLowerCase().includes(q) ||
                item.country?.toLowerCase().includes(q) ||
                item.message?.toLowerCase().includes(q);
            return statusOk && sourceOk && searchOk;
        });
    }, [inquiries, inquiryStatusFilter, inquirySourceFilter, inquirySearch]);

    const handleSelectInquiry = async (item) => {
        setSelectedInquiryId(item.id);
        if (item.status === 'new') {
            const { error } = await supabase
                .from('contact_submissions')
                .update({ status: 'read' })
                .eq('id', item.id);
            if (!error) {
                setInquiries((prev) =>
                    prev.map((row) => (row.id === item.id ? { ...row, status: 'read' } : row))
                );
            }
        }
    };

    const handleUpdateInquiryStatus = async (id, nextStatus) => {
        const { error } = await supabase
            .from('contact_submissions')
            .update({ status: nextStatus })
            .eq('id', id);

        if (error) {
            notify(`Failed to update status: ${error.message}`, 'error');
            return;
        }
        setInquiries((prev) =>
            prev.map((row) => (row.id === id ? { ...row, status: nextStatus } : row))
        );
        notify(`Marked inquiry as ${nextStatus}.`);
    };

    const handleSaveInquiryNotes = async () => {
        if (!selectedInquiry) return;
        setSavingNotes(true);
        const { error } = await supabase
            .from('contact_submissions')
            .update({ admin_notes: notesDraft.trim() || null })
            .eq('id', selectedInquiry.id);

        setSavingNotes(false);
        if (error) {
            notify(`Could not save notes: ${error.message}`, 'error');
            return;
        }
        setInquiries((prev) =>
            prev.map((row) =>
                row.id === selectedInquiry.id ? { ...row, admin_notes: notesDraft.trim() || null } : row
            )
        );
        notify('Internal notes saved.');
    };

    const handleDeleteInquiry = async (id) => {
        if (!window.confirm('Permanently delete this form submission?')) return;
        const { error } = await supabase.from('contact_submissions').delete().eq('id', id);
        if (error) {
            notify(`Delete failed: ${error.message}`, 'error');
            return;
        }
        setInquiries((prev) => prev.filter((row) => row.id !== id));
        if (selectedInquiryId === id) setSelectedInquiryId(null);
        notify('Submission deleted.');
    };

    // =========================================================================
    // Blog & Category Handlers
    // =========================================================================
    const availableBlogCategories = useMemo(() => {
        const seen = new Set();
        const list = [];

        blogCategories.forEach((cat) => {
            const name = (cat.name || '').trim();
            if (name && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                list.push({ id: cat.id, name, savedInDb: true });
            }
        });

        blogs.forEach((post) => {
            const name = (post.category || '').trim();
            if (name && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                list.push({ id: null, name, savedInDb: false });
            }
        });

        if (list.length === 0) {
            DEFAULT_BLOG_CATEGORIES.forEach((name) => {
                list.push({ id: null, name, savedInDb: false });
            });
        }

        return list;
    }, [blogCategories, blogs]);

    const blogCategoryCounts = useMemo(() => {
        const counts = new Map();
        blogs.forEach((post) => {
            const key = (post.category || '').trim().toLowerCase();
            if (key) counts.set(key, (counts.get(key) || 0) + 1);
        });
        return counts;
    }, [blogs]);

    const handleCreateCategory = async (rawName, selectForDraft = false) => {
        const trimmed = (rawName || '').trim();
        const catSlug = slugify(trimmed);
        if (!trimmed || !catSlug) {
            notify('Please enter a valid category name.', 'error');
            return false;
        }

        // If already exists, just select it cleanly
        const existing = availableBlogCategories.find(
            (c) => c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (existing) {
            if (selectForDraft) {
                setBlogDraft((p) => ({ ...p, category: existing.name }));
                setInlineCategoryOpen(false);
                setInlineCategoryName('');
            }
            notify(`Category "${existing.name}" already exists — selected!`);
            return true;
        }

        setSavingCategory(true);
        try {
            const nextOrder = blogCategories.length > 0
                ? Math.max(...blogCategories.map((c) => c.display_order || 0)) + 1
                : 1;

            const { data, error } = await supabase
                .from('blog_categories')
                .insert([{ name: trimmed, slug: catSlug, display_order: nextOrder }])
                .select()
                .single();

            if (error) throw error;

            setBlogCategories((prev) => [...prev, data]);
            if (selectForDraft) {
                setBlogDraft((p) => ({ ...p, category: data.name }));
                setInlineCategoryOpen(false);
                setInlineCategoryName('');
            } else {
                setNewCategoryName('');
            }
            notify(`Category "${data.name}" created!`);
            return true;
        } catch (err) {
            notify(`Could not create category: ${err.message}`, 'error');
            return false;
        } finally {
            setSavingCategory(false);
        }
    };

    const handleDeleteCategory = async (cat) => {
        if (!cat.id) return;
        const postCount = blogCategoryCounts.get(cat.name.toLowerCase()) || 0;
        const warn = postCount > 0
            ? `Remove "${cat.name}" from saved categories? (${postCount} existing post(s) will keep their label unless edited.)`
            : `Delete category "${cat.name}"?`;
        if (!window.confirm(warn)) return;

        const { error } = await supabase.from('blog_categories').delete().eq('id', cat.id);
        if (error) {
            notify(`Delete failed: ${error.message}`, 'error');
            return;
        }
        setBlogCategories((prev) => prev.filter((c) => c.id !== cat.id));
        if (blogCategoryFilter.toLowerCase() === cat.name.toLowerCase()) {
            setBlogCategoryFilter('all');
        }
        notify(`Category "${cat.name}" removed.`);
    };

    const filteredBlogs = useMemo(() => {
        const q = blogSearch.trim().toLowerCase();
        return blogs.filter((post) => {
            const statusOk =
                blogFilter === 'all' ||
                (blogFilter === 'published' && post.is_published) ||
                (blogFilter === 'draft' && !post.is_published);
            const catOk =
                blogCategoryFilter === 'all' ||
                (post.category || '').toLowerCase() === blogCategoryFilter.toLowerCase();
            const searchOk =
                !q ||
                post.title?.toLowerCase().includes(q) ||
                post.category?.toLowerCase().includes(q) ||
                post.slug?.toLowerCase().includes(q);
            return statusOk && catOk && searchOk;
        });
    }, [blogs, blogFilter, blogCategoryFilter, blogSearch]);

    const openNewBlogEditor = () => {
        const defaultCat = availableBlogCategories[0]?.name || 'Heritage';
        setBlogDraft({ ...EMPTY_BLOG, category: defaultCat });
        setSlugEditedManually(false);
        setInlineCategoryOpen(false);
        setInlineCategoryName('');
        setBlogEditorOpen(true);
    };

    const openEditBlogEditor = (post) => {
        setBlogDraft({
            id: post.id,
            title: post.title || '',
            slug: post.slug || '',
            excerpt: post.excerpt || '',
            content: post.content || '',
            cover_image: post.cover_image || '',
            category: post.category || availableBlogCategories[0]?.name || 'Heritage',
            author: post.author || 'Kasim Arts Editorial',
            read_time_minutes: post.read_time_minutes || 4,
            is_published: Boolean(post.is_published)
        });
        setSlugEditedManually(true);
        setInlineCategoryOpen(false);
        setInlineCategoryName('');
        setBlogEditorOpen(true);
    };

    const handleBlogTitleChange = (value) => {
        setBlogDraft((prev) => ({
            ...prev,
            title: value,
            slug: slugEditedManually ? prev.slug : slugify(value)
        }));
    };

    const handleBlogContentChange = (value) => {
        setBlogDraft((prev) => ({
            ...prev,
            content: value,
            read_time_minutes: estimateReadTime(value)
        }));
    };

    const handleUploadCoverImage = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            notify('Cover image must be under 5 MB.', 'error');
            return;
        }

        setUploadingCover(true);
        try {
            const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
            const cleanName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
            const { error: uploadError } = await supabase.storage
                .from('blog-images')
                .upload(cleanName, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data } = supabase.storage.from('blog-images').getPublicUrl(cleanName);
            setBlogDraft((prev) => ({ ...prev, cover_image: data.publicUrl }));
            notify('Cover image uploaded.');
        } catch (err) {
            notify(`Image upload failed: ${err.message}`, 'error');
        } finally {
            setUploadingCover(false);
            e.target.value = '';
        }
    };

    const handleSaveBlog = async (e) => {
        e.preventDefault();
        const title = blogDraft.title.trim();
        const slug = slugify(blogDraft.slug || title);
        const content = blogDraft.content.trim();

        if (!title || !slug || !content) {
            notify('Title, URL slug, and content are required.', 'error');
            return;
        }

        setSavingBlog(true);
        const payload = {
            title,
            slug,
            excerpt: blogDraft.excerpt.trim() || content.slice(0, 170).trim() + (content.length > 170 ? '...' : ''),
            content,
            cover_image: blogDraft.cover_image.trim() || null,
            category: blogDraft.category.trim() || 'Heritage',
            author: blogDraft.author.trim() || 'Kasim Arts Editorial',
            read_time_minutes: Math.max(1, Number(blogDraft.read_time_minutes) || estimateReadTime(content)),
            is_published: Boolean(blogDraft.is_published)
        };

        try {
            if (blogDraft.id) {
                const { data, error } = await supabase
                    .from('blogs')
                    .update(payload)
                    .eq('id', blogDraft.id)
                    .select()
                    .single();
                if (error) throw error;
                setBlogs((prev) => prev.map((b) => (b.id === data.id ? data : b)));
                notify('Blog post updated.');
            } else {
                const { data, error } = await supabase
                    .from('blogs')
                    .insert([{ ...payload, published_at: new Date().toISOString() }])
                    .select()
                    .single();
                if (error) throw error;
                setBlogs((prev) => [data, ...prev]);
                notify(data.is_published ? 'Blog post published!' : 'Draft saved.');
            }
            setBlogEditorOpen(false);
            setBlogDraft(EMPTY_BLOG);
        } catch (err) {
            const msg = err.code === '23505'
                ? 'That URL slug already exists. Choose a unique slug.'
                : err.message;
            notify(`Could not save blog: ${msg}`, 'error');
        } finally {
            setSavingBlog(false);
        }
    };

    const handleToggleBlogPublish = async (post) => {
        const nextPublished = !post.is_published;
        const { data, error } = await supabase
            .from('blogs')
            .update({ is_published: nextPublished })
            .eq('id', post.id)
            .select()
            .single();

        if (error) {
            notify(`Update failed: ${error.message}`, 'error');
            return;
        }
        setBlogs((prev) => prev.map((b) => (b.id === post.id ? data : b)));
        notify(nextPublished ? 'Article is now live.' : 'Article moved to drafts.');
    };

    const handleDeleteBlog = async (post) => {
        if (!window.confirm(`Delete "${post.title}" permanently?`)) return;
        const { error } = await supabase.from('blogs').delete().eq('id', post.id);
        if (error) {
            notify(`Delete failed: ${error.message}`, 'error');
            return;
        }
        setBlogs((prev) => prev.filter((b) => b.id !== post.id));
        notify('Blog post deleted.');
    };

    // =========================================================================
    // FAQ Handlers
    // =========================================================================
    const filteredFaqs = useMemo(() => {
        const q = faqSearch.trim().toLowerCase();
        if (!q) return faqs;
        return faqs.filter(
            (f) =>
                f.question?.toLowerCase().includes(q) ||
                f.answer?.toLowerCase().includes(q) ||
                f.category?.toLowerCase().includes(q)
        );
    }, [faqs, faqSearch]);

    const openNewFaqEditor = () => {
        const nextOrder = faqs.length > 0 ? Math.max(...faqs.map((f) => f.display_order || 0)) + 1 : 1;
        setFaqDraft({ ...EMPTY_FAQ, display_order: nextOrder });
        setFaqEditorOpen(true);
    };

    const openEditFaqEditor = (faq) => {
        setFaqDraft({
            id: faq.id,
            question: faq.question || '',
            answer: faq.answer || '',
            category: faq.category || 'General',
            display_order: faq.display_order ?? 0,
            is_active: Boolean(faq.is_active)
        });
        setFaqEditorOpen(true);
    };

    const handleSaveFaq = async (e) => {
        e.preventDefault();
        const question = faqDraft.question.trim();
        const answer = faqDraft.answer.trim();
        if (!question || !answer) {
            notify('Both question and answer are required.', 'error');
            return;
        }

        setSavingFaq(true);
        const payload = {
            question,
            answer,
            category: faqDraft.category.trim() || 'General',
            display_order: Number.isFinite(Number(faqDraft.display_order)) ? Number(faqDraft.display_order) : 0,
            is_active: Boolean(faqDraft.is_active)
        };

        try {
            if (faqDraft.id) {
                const { data, error } = await supabase
                    .from('faqs')
                    .update(payload)
                    .eq('id', faqDraft.id)
                    .select()
                    .single();
                if (error) throw error;
                setFaqs((prev) =>
                    prev
                        .map((f) => (f.id === data.id ? data : f))
                        .sort((a, b) => a.display_order - b.display_order || a.id - b.id)
                );
                notify('FAQ updated on live site.');
            } else {
                const { data, error } = await supabase
                    .from('faqs')
                    .insert([payload])
                    .select()
                    .single();
                if (error) throw error;
                setFaqs((prev) =>
                    [...prev, data].sort((a, b) => a.display_order - b.display_order || a.id - b.id)
                );
                notify('New FAQ added!');
            }
            setFaqEditorOpen(false);
            setFaqDraft(EMPTY_FAQ);
        } catch (err) {
            notify(`Could not save FAQ: ${err.message}`, 'error');
        } finally {
            setSavingFaq(false);
        }
    };

    const handleToggleFaqActive = async (faq) => {
        const nextActive = !faq.is_active;
        const { data, error } = await supabase
            .from('faqs')
            .update({ is_active: nextActive })
            .eq('id', faq.id)
            .select()
            .single();

        if (error) {
            notify(`Update failed: ${error.message}`, 'error');
            return;
        }
        setFaqs((prev) => prev.map((f) => (f.id === faq.id ? data : f)));
        notify(nextActive ? 'FAQ visible on website.' : 'FAQ hidden from website.');
    };

    const handleMoveFaq = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= faqs.length) return;

        const currentFaq = faqs[index];
        const swapFaq = faqs[targetIndex];
        const orderA = currentFaq.display_order ?? index + 1;
        const orderB = swapFaq.display_order ?? targetIndex + 1;
        const newOrderA = orderA === orderB ? (direction > 0 ? orderB + 1 : Math.max(0, orderB - 1)) : orderB;
        const newOrderB = orderA;

        const [resA, resB] = await Promise.all([
            supabase.from('faqs').update({ display_order: newOrderA }).eq('id', currentFaq.id),
            supabase.from('faqs').update({ display_order: newOrderB }).eq('id', swapFaq.id)
        ]);

        if (resA.error || resB.error) {
            notify('Could not reorder FAQs.', 'error');
            return;
        }

        setFaqs((prev) =>
            prev
                .map((f) => {
                    if (f.id === currentFaq.id) return { ...f, display_order: newOrderA };
                    if (f.id === swapFaq.id) return { ...f, display_order: newOrderB };
                    return f;
                })
                .sort((a, b) => a.display_order - b.display_order || a.id - b.id)
        );
    };

    const handleDeleteFaq = async (faq) => {
        if (!window.confirm('Delete this FAQ permanently?')) return;
        const { error } = await supabase.from('faqs').delete().eq('id', faq.id);
        if (error) {
            notify(`Delete failed: ${error.message}`, 'error');
            return;
        }
        setFaqs((prev) => prev.filter((f) => f.id !== faq.id));
        notify('FAQ deleted.');
    };

    // =========================================================================
    // Compact Visitor Stats & Cleanup
    // =========================================================================
    const todayVisitsCount = useMemo(() => {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        return visitors.filter((v) => new Date(v.created_at) >= startOfDay).length;
    }, [visitors]);

    const topLocations = useMemo(() => {
        const counts = new Map();
        visitors.forEach((v) => {
            const label = v.city && v.country
                ? `${v.city}, ${v.country_code || v.country}`
                : v.country || v.timezone || 'Unknown';
            counts.set(label, (counts.get(label) || 0) + 1);
        });
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
    }, [visitors]);

    const handleClearVisitorLogs = async () => {
        if (!window.confirm('Clear recorded visitor logs?')) return;
        const { error } = await supabase.from('visitor_logs').delete().gt('id', 0);
        if (error) {
            notify(`Could not clear logs: ${error.message}`, 'error');
            return;
        }
        setVisitors([]);
        setVisitorTotal(0);
        notify('Visitor logs cleared.');
    };

    const renderBlogEditorCard = () => (
        <div className="admin-inline-editor">
            <div className="admin-panel-header">
                <h2>{blogDraft.id ? 'Edit Blog Post' : 'Create New Blog Post'}</h2>
                <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => setBlogEditorOpen(false)}
                    aria-label="Close Editor"
                >
                    <FiX />
                </button>
            </div>

            <form onSubmit={handleSaveBlog} className="admin-editor-form">
                <div className="editor-grid-2">
                    <div className="admin-field">
                        <label>Post Title *</label>
                        <input
                            type="text"
                            value={blogDraft.title}
                            onChange={(e) => handleBlogTitleChange(e.target.value)}
                            placeholder="e.g., The Heritage of Pure Katan Banarasi Silk"
                            required
                        />
                    </div>

                    <div className="admin-field">
                        <label>URL Slug * (kasimarts.com/blog/...)</label>
                        <input
                            type="text"
                            value={blogDraft.slug}
                            onChange={(e) => {
                                setSlugEditedManually(true);
                                setBlogDraft((p) => ({ ...p, slug: slugify(e.target.value) }));
                            }}
                            placeholder="heritage-of-katan-silk"
                            required
                        />
                    </div>
                </div>

                <div className="editor-grid-3">
                    <div className="admin-field">
                        <label>Category (Select Previous or Create New)</label>
                        <div className="category-select-row">
                            <select
                                value={blogDraft.category}
                                onChange={(e) => setBlogDraft((p) => ({ ...p, category: e.target.value }))}
                            >
                                {availableBlogCategories.map((cat) => (
                                    <option key={cat.name} value={cat.name}>{cat.name}</option>
                                ))}
                                {blogDraft.category &&
                                    !availableBlogCategories.some(
                                        (c) => c.name.toLowerCase() === blogDraft.category.toLowerCase()
                                    ) && (
                                        <option value={blogDraft.category}>{blogDraft.category}</option>
                                    )}
                            </select>
                            <button
                                type="button"
                                className="admin-btn-outline sm"
                                onClick={() => setInlineCategoryOpen((v) => !v)}
                                title="Create a new blog category"
                            >
                                <FiPlus /> New
                            </button>
                        </div>
                        {inlineCategoryOpen && (
                            <div className="inline-new-cat-box">
                                <input
                                    type="text"
                                    placeholder="e.g., Bridal Banarasi"
                                    value={inlineCategoryName}
                                    onChange={(e) => setInlineCategoryName(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleCreateCategory(inlineCategoryName, true);
                                        }
                                    }}
                                />
                                <button
                                    type="button"
                                    className="admin-btn-gold sm-pad"
                                    disabled={savingCategory || !inlineCategoryName.trim()}
                                    onClick={() => handleCreateCategory(inlineCategoryName, true)}
                                >
                                    {savingCategory ? '...' : 'Add'}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="admin-field">
                        <label>Author</label>
                        <input
                            type="text"
                            value={blogDraft.author}
                            onChange={(e) => setBlogDraft((p) => ({ ...p, author: e.target.value }))}
                        />
                    </div>

                    <div className="admin-field">
                        <label>Read Time (minutes)</label>
                        <input
                            type="number"
                            min="1"
                            max="60"
                            value={blogDraft.read_time_minutes}
                            onChange={(e) => setBlogDraft((p) => ({ ...p, read_time_minutes: e.target.value }))}
                        />
                    </div>
                </div>

                <div className="admin-field">
                    <label>Cover Image (Upload or Paste Image URL)</label>
                    <div className="cover-upload-row">
                        <input
                            type="url"
                            value={blogDraft.cover_image}
                            onChange={(e) => setBlogDraft((p) => ({ ...p, cover_image: e.target.value }))}
                            placeholder="https://... or upload an image file"
                        />
                        <label className="admin-btn-outline upload-btn-label">
                            <FiUpload />
                            <span>{uploadingCover ? 'Uploading...' : 'Upload Image'}</span>
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                onChange={handleUploadCoverImage}
                                disabled={uploadingCover}
                                hidden
                            />
                        </label>
                    </div>
                    {blogDraft.cover_image && (
                        <div className="cover-preview-wrap">
                            <img src={blogDraft.cover_image} alt="Cover preview" />
                            <button
                                type="button"
                                className="admin-text-btn danger"
                                onClick={() => setBlogDraft((p) => ({ ...p, cover_image: '' }))}
                            >
                                Remove Image
                            </button>
                        </div>
                    )}
                </div>

                <div className="admin-field">
                    <label>Short Excerpt (shown on Blog listing card)</label>
                    <textarea
                        rows="2"
                        value={blogDraft.excerpt}
                        onChange={(e) => setBlogDraft((p) => ({ ...p, excerpt: e.target.value }))}
                        placeholder="One or two sentences summarizing the article..."
                    />
                </div>

                <div className="admin-field">
                    <label>Article Content * (separate paragraphs with blank lines; start lines with ## for headings or - for bullets)</label>
                    <textarea
                        rows="10"
                        value={blogDraft.content}
                        onChange={(e) => handleBlogContentChange(e.target.value)}
                        placeholder="Write your full article here..."
                        required
                    />
                </div>

                <div className="editor-footer-row">
                    <label className="admin-checkbox">
                        <input
                            type="checkbox"
                            checked={blogDraft.is_published}
                            onChange={(e) => setBlogDraft((p) => ({ ...p, is_published: e.target.checked }))}
                        />
                        <span>Publish live on website (`/blog`)</span>
                    </label>

                    <div className="editor-btn-group">
                        <button
                            type="button"
                            className="admin-btn-outline"
                            onClick={() => setBlogEditorOpen(false)}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="admin-btn-gold" disabled={savingBlog}>
                            {savingBlog ? 'Saving...' : blogDraft.id ? 'Update Post' : 'Save Blog Post'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );

    const renderFaqEditorCard = () => (
        <div className="admin-inline-editor">
            <div className="admin-panel-header">
                <h2>{faqDraft.id ? 'Edit FAQ' : 'Add New FAQ'}</h2>
                <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => setFaqEditorOpen(false)}
                    aria-label="Close FAQ Editor"
                >
                    <FiX />
                </button>
            </div>

            <form onSubmit={handleSaveFaq} className="admin-editor-form">
                <div className="admin-field">
                    <label>Question *</label>
                    <input
                        type="text"
                        value={faqDraft.question}
                        onChange={(e) => setFaqDraft((p) => ({ ...p, question: e.target.value }))}
                        placeholder="e.g., What is your minimum order quantity for wholesale sarees?"
                        required
                    />
                </div>

                <div className="admin-field">
                    <label>Answer *</label>
                    <textarea
                        rows="4"
                        value={faqDraft.answer}
                        onChange={(e) => setFaqDraft((p) => ({ ...p, answer: e.target.value }))}
                        placeholder="Write a clear, helpful answer for your buyers..."
                        required
                    />
                </div>

                <div className="editor-grid-2">
                    <div className="admin-field">
                        <label>Category</label>
                        <select
                            value={faqDraft.category}
                            onChange={(e) => setFaqDraft((p) => ({ ...p, category: e.target.value }))}
                        >
                            {FAQ_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                    </div>

                    <div className="admin-field">
                        <label>Display Order</label>
                        <input
                            type="number"
                            value={faqDraft.display_order}
                            onChange={(e) => setFaqDraft((p) => ({ ...p, display_order: e.target.value }))}
                        />
                    </div>
                </div>

                <div className="editor-footer-row">
                    <label className="admin-checkbox">
                        <input
                            type="checkbox"
                            checked={faqDraft.is_active}
                            onChange={(e) => setFaqDraft((p) => ({ ...p, is_active: e.target.checked }))}
                        />
                        <span>Visible on website (Home & Contact pages)</span>
                    </label>

                    <div className="editor-btn-group">
                        <button
                            type="button"
                            className="admin-btn-outline"
                            onClick={() => setFaqEditorOpen(false)}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="admin-btn-gold" disabled={savingFaq}>
                            {savingFaq ? 'Saving...' : faqDraft.id ? 'Update FAQ' : 'Add FAQ'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );

    // =========================================================================
    // Instagram Reels & Posts Handlers
    // =========================================================================
    const openNewInstaEditor = () => {
        const nextOrder = instaPosts.length > 0
            ? Math.max(...instaPosts.map((p) => p.display_order || 0)) + 1
            : 1;
        setInstaDraft({ ...EMPTY_INSTA, display_order: nextOrder });
        setInstaEditorOpen(true);
    };

    const openEditInstaEditor = (item) => {
        setInstaDraft({
            id: item.id,
            title: item.title || '',
            instagram_url: item.instagram_url || '',
            display_order: item.display_order ?? 1,
            is_active: Boolean(item.is_active)
        });
        setInstaEditorOpen(true);
    };

    const handleSaveInsta = async (e) => {
        e.preventDefault();
        const parsed = parseInstagramUrl(instaDraft.instagram_url);
        if (!parsed) {
            notify('Please paste a valid Instagram Reel or Post link (e.g., instagram.com/reel/... or instagram.com/p/...).', 'error');
            return;
        }

        setSavingInsta(true);
        const payload = {
            title: instaDraft.title.trim() || null,
            instagram_url: parsed.instagram_url,
            embed_url: parsed.embed_url,
            media_type: parsed.media_type,
            display_order: Number.isFinite(Number(instaDraft.display_order)) ? Number(instaDraft.display_order) : 1,
            is_active: Boolean(instaDraft.is_active)
        };

        try {
            if (instaDraft.id) {
                const { data, error } = await supabase
                    .from('instagram_posts')
                    .update(payload)
                    .eq('id', instaDraft.id)
                    .select()
                    .single();
                if (error) throw error;
                setInstaPosts((prev) =>
                    prev
                        .map((row) => (row.id === data.id ? data : row))
                        .sort((a, b) => a.display_order - b.display_order || b.id - a.id)
                );
                notify('Instagram embed updated.');
            } else {
                const { data, error } = await supabase
                    .from('instagram_posts')
                    .insert([payload])
                    .select()
                    .single();
                if (error) throw error;
                setInstaPosts((prev) =>
                    [...prev, data].sort((a, b) => a.display_order - b.display_order || b.id - a.id)
                );
                notify('Instagram Reel/Post added to Home page!');
            }
            setInstaEditorOpen(false);
            setInstaDraft(EMPTY_INSTA);
        } catch (err) {
            notify(`Could not save Instagram link: ${err.message}`, 'error');
        } finally {
            setSavingInsta(false);
        }
    };

    const handleToggleInstaActive = async (item) => {
        const nextActive = !item.is_active;
        const { data, error } = await supabase
            .from('instagram_posts')
            .update({ is_active: nextActive })
            .eq('id', item.id)
            .select()
            .single();

        if (error) {
            notify(`Update failed: ${error.message}`, 'error');
            return;
        }
        setInstaPosts((prev) => prev.map((row) => (row.id === item.id ? data : row)));
        notify(nextActive ? 'Shown on Home page.' : 'Hidden from Home page.');
    };

    const handleMoveInsta = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= instaPosts.length) return;

        const currentItem = instaPosts[index];
        const swapItem = instaPosts[targetIndex];
        const orderA = currentItem.display_order ?? index + 1;
        const orderB = swapItem.display_order ?? targetIndex + 1;
        const newOrderA = orderA === orderB ? (direction > 0 ? orderB + 1 : Math.max(0, orderB - 1)) : orderB;
        const newOrderB = orderA;

        const [resA, resB] = await Promise.all([
            supabase.from('instagram_posts').update({ display_order: newOrderA }).eq('id', currentItem.id),
            supabase.from('instagram_posts').update({ display_order: newOrderB }).eq('id', swapItem.id)
        ]);

        if (resA.error || resB.error) {
            notify('Could not reorder Instagram reels.', 'error');
            return;
        }

        setInstaPosts((prev) =>
            prev
                .map((row) => {
                    if (row.id === currentItem.id) return { ...row, display_order: newOrderA };
                    if (row.id === swapItem.id) return { ...row, display_order: newOrderB };
                    return row;
                })
                .sort((a, b) => a.display_order - b.display_order || b.id - a.id)
        );
    };

    const handleDeleteInsta = async (item) => {
        if (!window.confirm('Remove this Instagram Reel/Post from the website?')) return;
        const { error } = await supabase.from('instagram_posts').delete().eq('id', item.id);
        if (error) {
            notify(`Delete failed: ${error.message}`, 'error');
            return;
        }
        setInstaPosts((prev) => prev.filter((row) => row.id !== item.id));
        notify('Instagram item removed.');
    };

    const renderInstaEditorCard = () => (
        <div className="admin-inline-editor">
            <div className="admin-panel-header">
                <h2>{instaDraft.id ? 'Edit Instagram Reel / Post' : 'Add Instagram Reel or Post'}</h2>
                <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={() => setInstaEditorOpen(false)}
                    aria-label="Close Instagram Editor"
                >
                    <FiX />
                </button>
            </div>

            <form onSubmit={handleSaveInsta} className="admin-editor-form">
                <div className="admin-field">
                    <label>Instagram Reel or Post URL *</label>
                    <input
                        type="url"
                        value={instaDraft.instagram_url}
                        onChange={(e) => setInstaDraft((p) => ({ ...p, instagram_url: e.target.value }))}
                        placeholder="https://www.instagram.com/reel/XXXXXXXXXXX/ or https://www.instagram.com/p/XXXXXXXXXXX/"
                        required
                    />
                </div>

                <div className="editor-grid-2">
                    <div className="admin-field">
                        <label>Caption / Label (optional)</label>
                        <input
                            type="text"
                            value={instaDraft.title}
                            onChange={(e) => setInstaDraft((p) => ({ ...p, title: e.target.value }))}
                            placeholder="e.g., Bridal Katan Silk Weaving"
                        />
                    </div>

                    <div className="admin-field">
                        <label>Display Order (first 3 active show on Home)</label>
                        <input
                            type="number"
                            value={instaDraft.display_order}
                            onChange={(e) => setInstaDraft((p) => ({ ...p, display_order: e.target.value }))}
                        />
                    </div>
                </div>

                <div className="editor-footer-row">
                    <label className="admin-checkbox">
                        <input
                            type="checkbox"
                            checked={instaDraft.is_active}
                            onChange={(e) => setInstaDraft((p) => ({ ...p, is_active: e.target.checked }))}
                        />
                        <span>Display on Home page (above FAQ section)</span>
                    </label>

                    <div className="editor-btn-group">
                        <button
                            type="button"
                            className="admin-btn-outline"
                            onClick={() => setInstaEditorOpen(false)}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="admin-btn-gold" disabled={savingInsta}>
                            {savingInsta ? 'Saving...' : instaDraft.id ? 'Update Embed' : 'Add Reel / Post'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );

    const renderDeviceIcon = (device) => {
        if (device === 'Mobile') return <FiSmartphone />;
        if (device === 'Tablet') return <FiTablet />;
        return <FiMonitor />;
    };

    // =========================================================================
    // Loading & Login Views
    // =========================================================================
    if (authChecking) {
        return (
            <div className="admin-login-screen">
                <div className="admin-login-card text-center">
                    <p style={{ color: 'var(--text-muted)' }}>Checking admin session...</p>
                </div>
            </div>
        );
    }

    if (!adminSession) {
        return (
            <div className="admin-login-screen">
                <div className="admin-login-card">
                    <div className="admin-login-brand">
                        <img src={logo} alt="Kasim Arts" className="admin-brand-logo" />
                        <div>
                            <span className="admin-brand-name">KASIM ARTS</span>
                            <span className="admin-brand-sub">Admin Control Portal</span>
                        </div>
                    </div>

                    {loginError && (
                        <div className="admin-alert-error" role="alert">
                            {loginError}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="admin-login-form">
                        <div className="admin-field">
                            <label htmlFor="admin-username">Username</label>
                            <div className="admin-input-wrap">
                                <FiUser className="admin-input-icon" />
                                <input
                                    id="admin-username"
                                    type="text"
                                    autoComplete="username"
                                    placeholder="Enter admin username"
                                    value={loginForm.username}
                                    onChange={(e) => setLoginForm((p) => ({ ...p, username: e.target.value }))}
                                    required
                                />
                            </div>
                        </div>

                        <div className="admin-field">
                            <label htmlFor="admin-password">Password</label>
                            <div className="admin-input-wrap">
                                <FiLock className="admin-input-icon" />
                                <input
                                    id="admin-password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    placeholder="Enter admin password"
                                    value={loginForm.password}
                                    onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                                    required
                                />
                                <button
                                    type="button"
                                    className="admin-eye-btn"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <FiEyeOff /> : <FiEye />}
                                </button>
                            </div>
                        </div>

                        <button type="submit" className="admin-btn-gold full" disabled={loginLoading}>
                            {loginLoading ? 'Signing In...' : 'Sign In to Admin Panel'}
                        </button>
                    </form>

                    <div className="admin-login-footer">
                        <Link to="/">← Return to Kasim Arts Website</Link>
                    </div>
                </div>
            </div>
        );
    }

    // =========================================================================
    // Authenticated Admin Dashboard
    // =========================================================================
    const publishedBlogsCount = blogs.filter((b) => b.is_published).length;
    const activeFaqsCount = faqs.filter((f) => f.is_active).length;

    return (
        <div className="admin-shell">
            {toast && (
                <div className={`admin-toast ${toast.type}`}>
                    {toast.type === 'error' ? <FiX /> : <FiCheck />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Sidebar */}
            <aside className={`admin-sidebar ${mobileNavOpen ? 'open' : ''}`}>
                <div className="admin-sidebar-header">
                    <div className="admin-sidebar-brand">
                        <img src={logo} alt="Kasim Arts" className="admin-brand-logo sm" />
                        <div>
                            <span className="admin-brand-name sm">KASIM ARTS</span>
                            <span className="admin-brand-sub sm">Admin Desk</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="admin-mobile-close"
                        onClick={() => setMobileNavOpen(false)}
                        aria-label="Close Menu"
                    >
                        <FiX />
                    </button>
                </div>

                <nav className="admin-nav">
                    <button
                        type="button"
                        className={`admin-nav-btn ${activeTab === 'overview' ? 'active' : ''}`}
                        onClick={() => { setActiveTab('overview'); setMobileNavOpen(false); }}
                    >
                        <FiGrid />
                        <span>Overview</span>
                    </button>

                    <button
                        type="button"
                        className={`admin-nav-btn ${activeTab === 'inquiries' ? 'active' : ''}`}
                        onClick={() => { setActiveTab('inquiries'); setMobileNavOpen(false); }}
                    >
                        <FiInbox />
                        <span>Form Submissions</span>
                        {unreadCount > 0 && <span className="admin-nav-badge">{unreadCount}</span>}
                    </button>

                    <button
                        type="button"
                        className={`admin-nav-btn ${activeTab === 'blogs' ? 'active' : ''}`}
                        onClick={() => { setActiveTab('blogs'); setMobileNavOpen(false); }}
                    >
                        <FiFileText />
                        <span>Blog Posts</span>
                        <span className="admin-nav-count">{blogs.length}</span>
                    </button>

                    <button
                        type="button"
                        className={`admin-nav-btn ${activeTab === 'faqs' ? 'active' : ''}`}
                        onClick={() => { setActiveTab('faqs'); setMobileNavOpen(false); }}
                    >
                        <FiHelpCircle />
                        <span>FAQ Manager</span>
                        <span className="admin-nav-count">{faqs.length}</span>
                    </button>

                    <button
                        type="button"
                        className={`admin-nav-btn ${activeTab === 'instagram' ? 'active' : ''}`}
                        onClick={() => { setActiveTab('instagram'); setMobileNavOpen(false); }}
                    >
                        <FiInstagram />
                        <span>Instagram Reels</span>
                        <span className="admin-nav-count">{instaPosts.length}</span>
                    </button>
                </nav>

                <div className="admin-sidebar-footer">
                    <a href="/" target="_blank" rel="noopener noreferrer" className="admin-side-link">
                        <FiExternalLink /> View Live Website
                    </a>
                    <a href="/blog" target="_blank" rel="noopener noreferrer" className="admin-side-link">
                        <FiFileText /> View Public Blog
                    </a>
                    <button type="button" className="admin-logout-btn" onClick={handleLogout}>
                        <FiLogOut /> Sign Out
                    </button>
                </div>
            </aside>

            {mobileNavOpen && (
                <div className="admin-sidebar-backdrop" onClick={() => setMobileNavOpen(false)} />
            )}

            {/* Main Content */}
            <div className="admin-main">
                <header className="admin-topbar">
                    <div className="admin-topbar-left">
                        <button
                            type="button"
                            className="admin-hamburger"
                            onClick={() => setMobileNavOpen(true)}
                            aria-label="Open Navigation"
                        >
                            <FiMenu />
                        </button>
                        <div>
                            <h1 className="admin-page-heading">
                                {activeTab === 'overview' && 'Executive Overview'}
                                {activeTab === 'inquiries' && 'Submitted Forms & Contact Inquiries'}
                                {activeTab === 'blogs' && 'Blog & Journal Manager'}
                                {activeTab === 'faqs' && 'FAQ Manager'}
                                {activeTab === 'instagram' && 'Instagram Reels & Posts Showcase'}
                            </h1>
                            <span className="admin-user-pill">
                                Signed in as {adminSession.user?.app_metadata?.username || adminSession.user?.email}
                            </span>
                        </div>
                    </div>

                    <div className="admin-topbar-actions">
                        <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => loadAllData(true)}
                            title="Refresh all data"
                        >
                            <FiRefreshCw className={refreshing ? 'spin' : ''} />
                        </button>
                        <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={toggleTheme}
                            title="Switch Light / Dark theme"
                        >
                            {theme === 'dark' ? <FiSun /> : <FiMoon />}
                        </button>
                    </div>
                </header>

                <div className="admin-content">
                    {/* =====================================================
                       TAB 1: OVERVIEW (KPIs + Recent Inquiries + Compact Visitors)
                       ===================================================== */}
                    {activeTab === 'overview' && (
                        <>
                            <div className="admin-kpi-grid">
                                <div className="admin-kpi-card" onClick={() => setActiveTab('inquiries')}>
                                    <div className="kpi-icon"><FiInbox /></div>
                                    <div>
                                        <span className="kpi-label">Form Inquiries</span>
                                        <strong className="kpi-value">{inquiries.length}</strong>
                                        <span className="kpi-sub">
                                            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                                        </span>
                                    </div>
                                </div>

                                <div className="admin-kpi-card" onClick={() => setActiveTab('blogs')}>
                                    <div className="kpi-icon"><FiFileText /></div>
                                    <div>
                                        <span className="kpi-label">Blog Articles</span>
                                        <strong className="kpi-value">{publishedBlogsCount}</strong>
                                        <span className="kpi-sub">
                                            {blogs.length - publishedBlogsCount} drafts
                                        </span>
                                    </div>
                                </div>

                                <div className="admin-kpi-card" onClick={() => setActiveTab('faqs')}>
                                    <div className="kpi-icon"><FiHelpCircle /></div>
                                    <div>
                                        <span className="kpi-label">Active FAQs</span>
                                        <strong className="kpi-value">{activeFaqsCount}</strong>
                                        <span className="kpi-sub">{faqs.length} total items</span>
                                    </div>
                                </div>

                                <div className="admin-kpi-card static">
                                    <div className="kpi-icon"><FiGlobe /></div>
                                    <div>
                                        <span className="kpi-label">Website Visits</span>
                                        <strong className="kpi-value">{visitorTotal}</strong>
                                        <span className="kpi-sub">{todayVisitsCount} recent today</span>
                                    </div>
                                </div>
                            </div>

                            <div className="admin-overview-grid">
                                {/* Latest Inquiries Preview */}
                                <section className="admin-panel overview-card">
                                    <div className="admin-panel-header">
                                        <div className="panel-title-group">
                                            <h2>Latest Inquiries</h2>
                                            <span className="panel-count-pill">{inquiries.length}</span>
                                        </div>
                                        <button
                                            type="button"
                                            className="admin-text-btn"
                                            onClick={() => setActiveTab('inquiries')}
                                        >
                                            View All →
                                        </button>
                                    </div>

                                    {inquiries.length === 0 ? (
                                        <div className="admin-empty-centered">
                                            <FiInbox className="empty-centered-icon" />
                                            <strong>No inquiries submitted yet</strong>
                                            <p>Submissions from the Home and Contact forms appear here automatically.</p>
                                        </div>
                                    ) : (
                                        <div className="admin-mini-list">
                                            {inquiries.slice(0, 6).map((item) => (
                                                <div
                                                    key={item.id}
                                                    className={`admin-mini-row clickable ${item.status === 'new' ? 'unread' : ''}`}
                                                    onClick={() => {
                                                        setActiveTab('inquiries');
                                                        handleSelectInquiry(item);
                                                    }}
                                                >
                                                    <div className="mini-row-main">
                                                        <strong>{item.name}</strong>
                                                        <span className="mini-row-sub">
                                                            {item.company ? `${item.company} • ` : ''}
                                                            {item.country || item.email}
                                                        </span>
                                                    </div>
                                                    <div className="mini-row-meta">
                                                        <span className={`status-pill status-${item.status}`}>
                                                            {item.status}
                                                        </span>
                                                        <span className="mini-time">{formatRelativeTime(item.created_at)}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>

                                {/* Compact Website Visitors Widget (kept small by request) */}
                                <section className="admin-panel overview-card visitor-compact-panel">
                                    <div className="admin-panel-header">
                                        <div className="panel-title-group">
                                            <h2>Website Visitors</h2>
                                            <span className="panel-count-pill">Latest {visitors.length}</span>
                                        </div>
                                        {visitors.length > 0 && (
                                            <button
                                                type="button"
                                                className="admin-ghost-danger-btn"
                                                onClick={handleClearVisitorLogs}
                                            >
                                                Clear
                                            </button>
                                        )}
                                    </div>

                                    {topLocations.length > 0 && (
                                        <div className="visitor-location-chips">
                                            {topLocations.map(([loc, count]) => (
                                                <span key={loc} className="visitor-chip">
                                                    <FiMapPin />
                                                    <span>{loc}</span>
                                                    <strong>{count}</strong>
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {visitors.length === 0 ? (
                                        <div className="admin-empty-centered">
                                            <FiGlobe className="empty-centered-icon" />
                                            <strong>No visits logged yet</strong>
                                            <p>Public page visits record location and device automatically.</p>
                                        </div>
                                    ) : (
                                        <div className="visitor-compact-scroll">
                                            <table className="visitor-compact-table">
                                                <thead>
                                                    <tr>
                                                        <th>Location</th>
                                                        <th>Page</th>
                                                        <th>Device</th>
                                                        <th className="th-right">When</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {visitors.slice(0, 15).map((v) => (
                                                        <tr key={v.id}>
                                                            <td className="v-loc" title={formatFullLocation(v)}>
                                                                {formatLocation(v)}
                                                            </td>
                                                            <td className="v-page">
                                                                <code title={v.page_path}>{v.page_path}</code>
                                                            </td>
                                                            <td className="v-dev">
                                                                <span className="v-dev-inner">
                                                                    {renderDeviceIcon(v.device_type)}
                                                                    <span>{v.browser || v.device_type || 'Web'}</span>
                                                                </span>
                                                            </td>
                                                            <td className="v-time">{formatRelativeTime(v.created_at)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </section>
                            </div>
                        </>
                    )}

                    {/* =====================================================
                       TAB 2: FORM SUBMISSIONS (HOME & CONTACT)
                       ===================================================== */}
                    {activeTab === 'inquiries' && (
                        <div className="admin-section-stack">
                            <div className="admin-toolbar">
                                <div className="admin-filter-pills">
                                    {['all', 'new', 'read', 'replied', 'archived'].map((st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            className={`admin-pill ${inquiryStatusFilter === st ? 'active' : ''}`}
                                            onClick={() => setInquiryStatusFilter(st)}
                                        >
                                            {st === 'all' ? 'All' : st}
                                        </button>
                                    ))}
                                </div>

                                <div className="admin-toolbar-right">
                                    <select
                                        className="admin-select"
                                        value={inquirySourceFilter}
                                        onChange={(e) => setInquirySourceFilter(e.target.value)}
                                        aria-label="Filter by form source"
                                    >
                                        <option value="all">All Forms</option>
                                        <option value="contact">Contact Page</option>
                                        <option value="home">Home Page</option>
                                    </select>

                                    <div className="admin-search-input">
                                        <FiSearch />
                                        <input
                                            type="search"
                                            placeholder="Search name, email, company..."
                                            value={inquirySearch}
                                            onChange={(e) => setInquirySearch(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="inquiries-split-layout">
                                {/* Left list */}
                                <div className="admin-panel inquiries-list-pane">
                                    {filteredInquiries.length === 0 ? (
                                        <div className="admin-empty-sm">No matching form submissions.</div>
                                    ) : (
                                        filteredInquiries.map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={`inquiry-list-item ${selectedInquiryId === item.id ? 'selected' : ''} ${item.status === 'new' ? 'unread' : ''}`}
                                                onClick={() => handleSelectInquiry(item)}
                                            >
                                                <div className="inquiry-item-top">
                                                    <strong>{item.name}</strong>
                                                    <span className={`status-pill status-${item.status}`}>{item.status}</span>
                                                </div>
                                                <div className="inquiry-item-sub">
                                                    {item.company && <span>{item.company}</span>}
                                                    {item.country && <span>• {item.country}</span>}
                                                </div>
                                                <p className="inquiry-item-snippet">{item.message}</p>
                                                <div className="inquiry-item-foot">
                                                    <span className="source-tag">
                                                        {item.source_page === 'home' ? 'Home Form' : 'Contact Page'}
                                                    </span>
                                                    <span>{formatRelativeTime(item.created_at)}</span>
                                                </div>
                                            </button>
                                        ))
                                    )}
                                </div>

                                {/* Right detail */}
                                <div className="admin-panel inquiry-detail-pane">
                                    {!selectedInquiry ? (
                                        <div className="admin-empty-lg">
                                            <FiMessageSquare />
                                            <p>Select a submission to inspect full details, reply, or update status.</p>
                                        </div>
                                    ) : (
                                        <div className="inquiry-detail-body">
                                            <div className="detail-header">
                                                <div>
                                                    <div className="detail-badges">
                                                        <span className={`status-pill status-${selectedInquiry.status}`}>
                                                            {selectedInquiry.status}
                                                        </span>
                                                        <span className="source-tag">
                                                            {selectedInquiry.source_page === 'home' ? 'Home Form' : 'Contact Page'}
                                                        </span>
                                                        {selectedInquiry.inquiry_type && (
                                                            <span className="type-tag">{selectedInquiry.inquiry_type}</span>
                                                        )}
                                                    </div>
                                                    <h2>{selectedInquiry.name}</h2>
                                                    <span className="detail-date">
                                                        <FiClock /> {formatDateTime(selectedInquiry.created_at)}
                                                    </span>
                                                </div>

                                                <div className="detail-header-actions">
                                                    <select
                                                        className="admin-select"
                                                        value={selectedInquiry.status}
                                                        onChange={(e) => handleUpdateInquiryStatus(selectedInquiry.id, e.target.value)}
                                                        aria-label="Update inquiry status"
                                                    >
                                                        <option value="new">New</option>
                                                        <option value="read">Read</option>
                                                        <option value="replied">Replied</option>
                                                        <option value="archived">Archived</option>
                                                    </select>
                                                    <button
                                                        type="button"
                                                        className="admin-btn-danger-icon"
                                                        onClick={() => handleDeleteInquiry(selectedInquiry.id)}
                                                        title="Delete submission"
                                                    >
                                                        <FiTrash2 />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="detail-meta-grid">
                                                <div>
                                                    <label>Email</label>
                                                    <a href={`mailto:${selectedInquiry.email}`}>{selectedInquiry.email}</a>
                                                </div>
                                                <div>
                                                    <label>Phone</label>
                                                    <span>{selectedInquiry.phone || '—'}</span>
                                                </div>
                                                <div>
                                                    <label>Company</label>
                                                    <span>{selectedInquiry.company || '—'}</span>
                                                </div>
                                                <div>
                                                    <label>Country</label>
                                                    <span>{selectedInquiry.country || '—'}</span>
                                                </div>
                                            </div>

                                            <div className="detail-message-box">
                                                <label>Message</label>
                                                <p>{selectedInquiry.message}</p>
                                            </div>

                                            <div className="detail-quick-replies">
                                                <a
                                                    href={`mailto:${selectedInquiry.email}?subject=${encodeURIComponent(`Re: Your Inquiry with Kasim Arts`)}`}
                                                    className="admin-btn-gold"
                                                    onClick={() => handleUpdateInquiryStatus(selectedInquiry.id, 'replied')}
                                                >
                                                    <FiMail /> Reply via Email
                                                </a>
                                                {selectedInquiry.phone && (
                                                    <a
                                                        href={`https://wa.me/${selectedInquiry.phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(`Hello ${selectedInquiry.name}, thank you for contacting Kasim Arts.`)}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="admin-btn-outline"
                                                    >
                                                        <FiPhone /> WhatsApp
                                                    </a>
                                                )}
                                            </div>

                                            <div className="detail-notes-section">
                                                <label htmlFor="inquiry-admin-notes">Internal Admin Notes</label>
                                                <textarea
                                                    id="inquiry-admin-notes"
                                                    rows="3"
                                                    placeholder="Add follow-up notes, quotes sent, or buyer details..."
                                                    value={notesDraft}
                                                    onChange={(e) => setNotesDraft(e.target.value)}
                                                />
                                                <button
                                                    type="button"
                                                    className="admin-btn-outline"
                                                    onClick={handleSaveInquiryNotes}
                                                    disabled={savingNotes}
                                                >
                                                    {savingNotes ? 'Saving...' : 'Save Notes'}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* =====================================================
                       TAB 3: BLOG MANAGER
                       ===================================================== */}
                    {activeTab === 'blogs' && (
                        <div className="admin-section-stack">
                            <div className="admin-toolbar">
                                <div className="admin-filter-pills">
                                    {['all', 'published', 'draft'].map((f) => (
                                        <button
                                            key={f}
                                            type="button"
                                            className={`admin-pill ${blogFilter === f ? 'active' : ''}`}
                                            onClick={() => setBlogFilter(f)}
                                        >
                                            {f === 'all' ? 'All Posts' : f}
                                        </button>
                                    ))}
                                </div>

                                <div className="admin-toolbar-right">
                                    <div className="admin-search-input">
                                        <FiSearch />
                                        <input
                                            type="search"
                                            placeholder="Search blog titles..."
                                            value={blogSearch}
                                            onChange={(e) => setBlogSearch(e.target.value)}
                                        />
                                    </div>
                                    <button type="button" className="admin-btn-gold" onClick={openNewBlogEditor}>
                                        <FiPlus /> New Blog Post
                                    </button>
                                </div>
                            </div>

                            {/* Blog Categories Manager Strip */}
                            <section className="admin-panel category-manager-panel">
                                <div className="category-manager-header">
                                    <div className="category-manager-title">
                                        <FiTag />
                                        <h3>Blog Categories</h3>
                                        <span className="panel-sub-note">Click a category to filter, or add a new one</span>
                                    </div>
                                    <form
                                        className="category-add-inline"
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            handleCreateCategory(newCategoryName, false);
                                        }}
                                    >
                                        <input
                                            type="text"
                                            placeholder="New category name..."
                                            value={newCategoryName}
                                            onChange={(e) => setNewCategoryName(e.target.value)}
                                            aria-label="New blog category name"
                                        />
                                        <button
                                            type="submit"
                                            className="admin-btn-outline sm"
                                            disabled={savingCategory || !newCategoryName.trim()}
                                        >
                                            <FiPlus /> {savingCategory ? 'Adding...' : 'Add Category'}
                                        </button>
                                    </form>
                                </div>

                                <div className="category-chips-wrap">
                                    <button
                                        type="button"
                                        className={`category-chip ${blogCategoryFilter === 'all' ? 'active' : ''}`}
                                        onClick={() => setBlogCategoryFilter('all')}
                                    >
                                        <span>All Categories</span>
                                        <span className="chip-count">{blogs.length}</span>
                                    </button>
                                    {availableBlogCategories.map((cat) => {
                                        const isSelected = blogCategoryFilter.toLowerCase() === cat.name.toLowerCase();
                                        const count = blogCategoryCounts.get(cat.name.toLowerCase()) || 0;
                                        return (
                                            <div
                                                key={cat.name}
                                                className={`category-chip ${isSelected ? 'active' : ''}`}
                                            >
                                                <button
                                                    type="button"
                                                    className="chip-select-btn"
                                                    onClick={() => setBlogCategoryFilter(isSelected ? 'all' : cat.name)}
                                                >
                                                    <span>{cat.name}</span>
                                                    <span className="chip-count">{count}</span>
                                                </button>
                                                {cat.savedInDb && (
                                                    <button
                                                        type="button"
                                                        className="chip-delete-btn"
                                                        onClick={() => handleDeleteCategory(cat)}
                                                        title={`Delete "${cat.name}" category`}
                                                        aria-label={`Delete ${cat.name} category`}
                                                    >
                                                        <FiX />
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* New Blog Post Editor (only at top when creating new) */}
                            {blogEditorOpen && !blogDraft.id && (
                                <section className="admin-panel admin-editor-panel">
                                    {renderBlogEditorCard()}
                                </section>
                            )}

                            <div className="admin-panel">
                                {filteredBlogs.length === 0 ? (
                                    <div className="admin-empty-sm">No blog posts found. Click "New Blog Post" to publish your first article.</div>
                                ) : (
                                    <div className="admin-cards-list">
                                        {filteredBlogs.map((post) => {
                                            const isEditingThis = blogEditorOpen && blogDraft.id === post.id;
                                            if (isEditingThis) {
                                                return (
                                                    <div key={post.id} className="admin-list-card editing-inline">
                                                        {renderBlogEditorCard()}
                                                    </div>
                                                );
                                            }
                                            return (
                                                <div key={post.id} className="admin-list-card">
                                                    <div className="list-card-main">
                                                        <div className="list-card-badges">
                                                            <span className={`status-pill ${post.is_published ? 'status-replied' : 'status-archived'}`}>
                                                                {post.is_published ? 'Published' : 'Draft'}
                                                            </span>
                                                            <span className="type-tag">{post.category}</span>
                                                            <span className="mini-time">{formatDateTime(post.published_at)}</span>
                                                        </div>
                                                        <h3>{post.title}</h3>
                                                        <p className="list-card-excerpt">{post.excerpt}</p>
                                                        <code className="slug-code">/blog/{post.slug}</code>
                                                    </div>

                                                    <div className="list-card-actions">
                                                        {post.is_published && (
                                                            <a
                                                                href={`/blog/${post.slug}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="admin-btn-outline sm"
                                                            >
                                                                <FiExternalLink /> View
                                                            </a>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="admin-btn-outline sm"
                                                            onClick={() => handleToggleBlogPublish(post)}
                                                        >
                                                            {post.is_published ? 'Unpublish' : 'Publish'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-outline sm"
                                                            onClick={() => openEditBlogEditor(post)}
                                                        >
                                                            <FiEdit2 /> Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-danger-icon"
                                                            onClick={() => handleDeleteBlog(post)}
                                                            title="Delete post"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* =====================================================
                       TAB 4: FAQ MANAGER
                       ===================================================== */}
                    {activeTab === 'faqs' && (
                        <div className="admin-section-stack">
                            <div className="admin-toolbar">
                                <div className="admin-search-input">
                                    <FiSearch />
                                    <input
                                        type="search"
                                        placeholder="Search FAQs..."
                                        value={faqSearch}
                                        onChange={(e) => setFaqSearch(e.target.value)}
                                    />
                                </div>

                                <button type="button" className="admin-btn-gold" onClick={openNewFaqEditor}>
                                    <FiPlus /> Add New FAQ
                                </button>
                            </div>

                            {/* New FAQ Editor (only at top when adding new) */}
                            {faqEditorOpen && !faqDraft.id && (
                                <section className="admin-panel admin-editor-panel">
                                    {renderFaqEditorCard()}
                                </section>
                            )}

                            <div className="admin-panel">
                                {filteredFaqs.length === 0 ? (
                                    <div className="admin-empty-sm">No FAQs found. Click "Add New FAQ" to create one.</div>
                                ) : (
                                    <div className="admin-cards-list">
                                        {filteredFaqs.map((faq, idx) => {
                                            const isEditingThis = faqEditorOpen && faqDraft.id === faq.id;
                                            if (isEditingThis) {
                                                return (
                                                    <div key={faq.id} className="admin-list-card editing-inline">
                                                        {renderFaqEditorCard()}
                                                    </div>
                                                );
                                            }
                                            return (
                                                <div key={faq.id} className="admin-list-card">
                                                    <div className="list-card-main">
                                                        <div className="list-card-badges">
                                                            <span className="order-badge">#{faq.display_order}</span>
                                                            <span className={`status-pill ${faq.is_active ? 'status-replied' : 'status-archived'}`}>
                                                                {faq.is_active ? 'Active' : 'Hidden'}
                                                            </span>
                                                            <span className="type-tag">{faq.category}</span>
                                                        </div>
                                                        <h3>{faq.question}</h3>
                                                        <p className="list-card-excerpt">{faq.answer}</p>
                                                    </div>

                                                    <div className="list-card-actions">
                                                        {!faqSearch && (
                                                            <div className="reorder-group">
                                                                <button
                                                                    type="button"
                                                                    className="admin-icon-btn sm"
                                                                    disabled={idx === 0}
                                                                    onClick={() => handleMoveFaq(idx, -1)}
                                                                    title="Move Up"
                                                                >
                                                                    <FiArrowUp />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="admin-icon-btn sm"
                                                                    disabled={idx === faqs.length - 1}
                                                                    onClick={() => handleMoveFaq(idx, 1)}
                                                                    title="Move Down"
                                                                >
                                                                    <FiArrowDown />
                                                                </button>
                                                            </div>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="admin-btn-outline sm"
                                                            onClick={() => handleToggleFaqActive(faq)}
                                                        >
                                                            {faq.is_active ? 'Hide' : 'Show'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-outline sm"
                                                            onClick={() => openEditFaqEditor(faq)}
                                                        >
                                                            <FiEdit2 /> Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-danger-icon"
                                                            onClick={() => handleDeleteFaq(faq)}
                                                            title="Delete FAQ"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* =====================================================
                       TAB 5: INSTAGRAM REELS & POSTS SHOWCASE
                       ===================================================== */}
                    {activeTab === 'instagram' && (
                        <div className="admin-section-stack">
                            <div className="admin-toolbar">
                                <a
                                    href={INSTAGRAM_PROFILE_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="admin-btn-outline"
                                >
                                    <FiInstagram /> Open @kasim_arts on Instagram <FiExternalLink />
                                </a>

                                <button type="button" className="admin-btn-gold" onClick={openNewInstaEditor}>
                                    <FiPlus /> Add Reel / Post URL
                                </button>
                            </div>

                            <section className="admin-panel insta-howto-panel">
                                <h3>How to Embed Instagram Reels &amp; Posts</h3>
                                <p>
                                    1. Open any public Reel or Post on <strong>@kasim_arts</strong> and tap <strong>Share → Copy Link</strong>. &nbsp;
                                    2. Click <strong>Add Reel / Post URL</strong> and paste the link. &nbsp;
                                    3. The top <strong>3 active items</strong> automatically embed live on the Home page right above the FAQ section.
                                </p>
                            </section>

                            {instaEditorOpen && !instaDraft.id && (
                                <section className="admin-panel admin-editor-panel">
                                    {renderInstaEditorCard()}
                                </section>
                            )}

                            <div className="admin-panel">
                                {instaPosts.length === 0 ? (
                                    <div className="admin-empty-sm">
                                        No Instagram Reel or Post URLs added yet. Click &ldquo;Add Reel / Post URL&rdquo; and paste up to 3 links from @kasim_arts to embed them live on the Home page.
                                    </div>
                                ) : (
                                    <div className="admin-cards-list">
                                        {instaPosts.map((item, idx) => {
                                            const isEditingThis = instaEditorOpen && instaDraft.id === item.id;
                                            if (isEditingThis) {
                                                return (
                                                    <div key={item.id} className="admin-list-card editing-inline">
                                                        {renderInstaEditorCard()}
                                                    </div>
                                                );
                                            }
                                            return (
                                                <div key={item.id} className="admin-list-card">
                                                    <div className="list-card-main">
                                                        <div className="list-card-badges">
                                                            <span className="order-badge">#{item.display_order}</span>
                                                            <span className={`status-pill ${item.is_active ? 'status-replied' : 'status-archived'}`}>
                                                                {item.is_active ? 'Visible' : 'Hidden'}
                                                            </span>
                                                            <span className="type-tag">{item.media_type}</span>
                                                        </div>
                                                        <h3>{item.title || `Instagram ${item.media_type === 'post' ? 'Post' : 'Reel'}`}</h3>
                                                        <code className="slug-code">{item.instagram_url}</code>
                                                    </div>

                                                    <div className="list-card-actions">
                                                        <div className="reorder-group">
                                                            <button
                                                                type="button"
                                                                className="admin-icon-btn sm"
                                                                disabled={idx === 0}
                                                                onClick={() => handleMoveInsta(idx, -1)}
                                                                title="Move Up"
                                                            >
                                                                <FiArrowUp />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="admin-icon-btn sm"
                                                                disabled={idx === instaPosts.length - 1}
                                                                onClick={() => handleMoveInsta(idx, 1)}
                                                                title="Move Down"
                                                            >
                                                                <FiArrowDown />
                                                            </button>
                                                        </div>
                                                        <a
                                                            href={item.instagram_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="admin-btn-outline sm"
                                                        >
                                                            <FiExternalLink /> Open
                                                        </a>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-outline sm"
                                                            onClick={() => handleToggleInstaActive(item)}
                                                        >
                                                            {item.is_active ? 'Hide' : 'Show'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-outline sm"
                                                            onClick={() => openEditInstaEditor(item)}
                                                        >
                                                            <FiEdit2 /> Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-btn-danger-icon"
                                                            onClick={() => handleDeleteInsta(item)}
                                                            title="Delete Instagram item"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Admin;
