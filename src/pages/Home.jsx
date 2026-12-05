import React, { useEffect } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import Hero from '../components/sections/Hero';
import BrandPositioning from '../components/sections/BrandPositioning';
import CollectionsPreview from '../components/sections/CollectionsPreview';
import VideoSection from '../components/sections/VideoSection';
import VisitSection from '../components/sections/VisitSection';
import CTABanner from '../components/common/CTABanner';
import ContactFormSection from '../components/sections/ContactFormSection';
import InstagramSection from '../components/sections/InstagramSection';
import FAQSection from '../components/sections/FAQSection';

const Home = () => {
    const { t } = useLanguage();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <div className="page-home">
            <Hero />
            <BrandPositioning />
            <CollectionsPreview />
            <VideoSection />
            <VisitSection />
            <InstagramSection />
            <FAQSection />
            <ContactFormSection title={t('home.contactForm.title')} showHeader={true} sourcePage="home" />
            <CTABanner />
        </div>
    );
};

export default Home;
