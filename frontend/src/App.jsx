import { Toaster } from 'react-hot-toast';
import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Protected from './components/Protected';
import PublicNav from './components/PublicNav';
import SiteFooter from './components/SiteFooter';
import { useI18n } from './context/I18nContext';
import AdminGarages from './pages/admin/AdminGarages';
import AdminHome from './pages/admin/AdminHome';
import AdminPayments from './pages/admin/AdminPayments';
import AdminPayouts from './pages/admin/AdminPayouts';
import { ChatList, ChatThread } from './pages/Chats';
import Prices from './pages/garage/Prices';
import Garages from './pages/traveler/Garages';
import GarageView from './pages/traveler/GarageView';
import AdminRequests from './pages/admin/AdminRequests';
import AdminSettings from './pages/admin/AdminSettings';
import AdminSlides from './pages/admin/AdminSlides';
import AdminContent from './pages/admin/AdminContent';
import AdminUsers from './pages/admin/AdminUsers';
import AdminLogin from './pages/AdminLogin';
import Earnings from './pages/garage/Earnings';
import GarageHome from './pages/garage/GarageHome';
import GarageJobs from './pages/garage/GarageJobs';
import GarageProfile from './pages/garage/GarageProfile';
import GarageRequest from './pages/garage/GarageRequest';
import Subscription from './pages/garage/Subscription';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Doorstep from './pages/traveler/Doorstep';
import Glovebox from './pages/traveler/Glovebox';
import MyRequests from './pages/traveler/MyRequests';
import OfflineMode from './pages/traveler/OfflineMode';
import RequestDetail from './pages/traveler/RequestDetail';
import SosHome from './pages/traveler/SosHome';
import Vehicles from './pages/traveler/Vehicles';

const T = ({ k }) => useI18n().t(k);

const NotFound = () => (
  <>
    <PublicNav />
    <div className="auth-wrap with-nav"><div className="card empty"><h2><T k="notFound.title" /></h2><Link className="btn primary" to="/"><T k="notFound.home" /></Link></div></div>
    <SiteFooter />
  </>
);

export default function App() {
  return (
    <>
      <Toaster position="top-center" toastOptions={{ duration: 4000, style: { background: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--edge)', borderRadius: 999, boxShadow: 'var(--shadow-lg)' } }} />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<AdminLogin />} />

        <Route element={<Protected role="traveler" />}>
          <Route path="/app" element={<Layout />}>
            <Route index element={<SosHome />} />
            <Route path="requests" element={<MyRequests />} />
            <Route path="requests/:id" element={<RequestDetail />} />
            <Route path="doorstep" element={<Doorstep />} />
            <Route path="glovebox" element={<Glovebox />} />
            <Route path="vehicles" element={<Vehicles />} />
            <Route path="offline" element={<OfflineMode />} />
            <Route path="garages" element={<Garages />} />
            <Route path="garages/:id" element={<GarageView />} />
            <Route path="chats" element={<ChatList />} />
            <Route path="chats/:id" element={<ChatThread />} />
          </Route>
        </Route>

        <Route element={<Protected role="garage" />}>
          <Route path="/garage" element={<Layout />}>
            <Route index element={<GarageHome />} />
            <Route path="profile" element={<GarageProfile />} />
            <Route path="jobs" element={<GarageJobs />} />
            <Route path="requests/:id" element={<GarageRequest />} />
            <Route path="earnings" element={<Earnings />} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="prices" element={<Prices />} />
            <Route path="chats" element={<ChatList />} />
            <Route path="chats/:id" element={<ChatThread />} />
          </Route>
        </Route>

        <Route element={<Protected role="admin" />}>
          <Route path="/admin" element={<Layout />}>
            <Route index element={<AdminHome />} />
            <Route path="garages" element={<AdminGarages />} />
            <Route path="requests" element={<AdminRequests />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="payouts" element={<AdminPayouts />} />
            <Route path="slides" element={<AdminSlides />} />
            <Route path="content" element={<AdminContent />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
