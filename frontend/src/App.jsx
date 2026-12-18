import { Toaster } from 'react-hot-toast';
import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Protected from './components/Protected';
import AdminGarages from './pages/admin/AdminGarages';
import AdminHome from './pages/admin/AdminHome';
import AdminPayments from './pages/admin/AdminPayments';
import AdminRequests from './pages/admin/AdminRequests';
import AdminSettings from './pages/admin/AdminSettings';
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
import PaymentResult from './pages/PaymentResult';
import Doorstep from './pages/traveler/Doorstep';
import Glovebox from './pages/traveler/Glovebox';
import MyRequests from './pages/traveler/MyRequests';
import OfflineMode from './pages/traveler/OfflineMode';
import RequestDetail from './pages/traveler/RequestDetail';
import SosHome from './pages/traveler/SosHome';
import Vehicles from './pages/traveler/Vehicles';

const NotFound = () => (
  <div className="container narrow"><div className="card empty"><div className="icon">🧭</div><h2>Page not found</h2><Link className="btn primary" to="/">Go home</Link></div></div>
);

export default function App() {
  return (
    <>
      <Toaster position="top-center" toastOptions={{ duration: 4000 }} />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/payment-success" element={<PaymentResult success />} />
        <Route path="/payment-failure" element={<PaymentResult success={false} />} />

        <Route element={<Protected role="traveler" />}>
          <Route path="/app" element={<Layout />}>
            <Route index element={<SosHome />} />
            <Route path="requests" element={<MyRequests />} />
            <Route path="requests/:id" element={<RequestDetail />} />
            <Route path="doorstep" element={<Doorstep />} />
            <Route path="glovebox" element={<Glovebox />} />
            <Route path="vehicles" element={<Vehicles />} />
            <Route path="offline" element={<OfflineMode />} />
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
          </Route>
        </Route>

        <Route element={<Protected role="admin" />}>
          <Route path="/admin" element={<Layout />}>
            <Route index element={<AdminHome />} />
            <Route path="garages" element={<AdminGarages />} />
            <Route path="requests" element={<AdminRequests />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
