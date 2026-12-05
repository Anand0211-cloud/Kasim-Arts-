import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import VisitorTracker from './components/common/VisitorTracker';
import Home from './pages/Home';
import About from './pages/About';
import Collections from './pages/Collections';
import Manufacturing from './pages/Manufacturing';
import Contact from './pages/Contact';
import Connect from './pages/Connect';
import MainQR from './pages/MainQR';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Terms from './pages/Terms';
import Admin from './pages/Admin';
import { LanguageProvider } from './contexts/LanguageContext';

function App() {
  return (
    <LanguageProvider>
      <Router>
        <VisitorTracker />
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/manufacturing" element={<Manufacturing />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/connect" element={<Connect />} />
            <Route path="/card" element={<Connect />} />
            <Route path="/qr" element={<MainQR />} />
            <Route path="/main-qr" element={<MainQR />} />
            <Route path="/card-qr" element={<MainQR />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </Layout>
      </Router>
    </LanguageProvider>
  );
}

export default App;
