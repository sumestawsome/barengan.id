import { Outlet } from 'react-router-dom';
import ChatWidget from '@/components/ai/ChatWidget';
import Footer from './Footer';
import Navbar from './Navbar';

/**
 * Layout utama Frontpage (Publik & Customer) lengkap dengan mount ChatWidget AI.
 */
export default function CustomerLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      <Navbar />
      <main className="min-h-[calc(100vh-140px)] flex-1">
        <Outlet />
      </main>
      <Footer />
      <ChatWidget />
    </div>
  );
}
