import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, Spinner } from '../../components/ui';
import { useI18n } from '../../context/I18nContext';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { dateTime } from '../../lib/format';

const ROLE = { traveler: 'auth.traveler', garage: 'cx.role.garage', admin: 'cx.role.admin' };

export default function AdminUsers() {
  const { t } = useI18n();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, reload } = useApi(`/admin/users?role=${role}&q=${encodeURIComponent(q)}`);
  const toggle = async (u) => {
    try { await api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive }); reload(); } catch (e) { toast.error(e.message); }
  };
  return (
    <>
      <div className="page-head"><div><h1>{t('nav.users')}</h1></div>
        <div className="row">
          <select value={role} onChange={(e) => setRole(e.target.value)} style={{ flex: '1 1 140px' }}><option value="">{t('cx.users.allRoles')}</option><option value="traveler">{t('cx.users.motorists')}</option><option value="garage">{t('nav.garages')}</option><option value="admin">{t('cx.users.admins')}</option></select>
          <input placeholder={t('cx.users.search')} value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px' }} />
        </div>
      </div>
      <div className="card">
        {loading && !data ? <Spinner /> : !data?.users?.length ? <Empty title={t('cx.users.empty')} /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t('cx.users.account')}</th><th>{t('cx.users.name')}</th><th>{t('cx.users.role')}</th><th>{t('cx.users.joined')}</th><th>{t('cx.users.lastLogin')}</th><th>{t('cx.common.status')}</th><th /></tr></thead>
            <tbody>{data.users.map((u) => (
              <tr key={u._id}>
                <td>{u.email || '—'}<br /><small className="muted">{u.phone}</small></td><td>{u.name || '—'}</td><td><span className="badge">{ROLE[u.role] ? t(ROLE[u.role]) : u.role}</span></td>
                <td><small>{dateTime(u.createdAt)}</small></td><td><small>{dateTime(u.lastLoginAt)}</small></td>
                <td>{u.isActive ? <span className="badge ok">{t('cx.common.active')}</span> : <span className="badge danger">{t('cx.users.disabled')}</span>}</td>
                <td>{u.role !== 'admin' && <button className={`btn sm ${u.isActive ? 'danger' : 'ghost'}`} onClick={() => toggle(u)}>{u.isActive ? t('cx.users.disable') : t('cx.users.enable')}</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
