import { useState } from 'react';
import toast from 'react-hot-toast';
import { Empty, Spinner } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import api from '../../lib/api';
import { dateTime } from '../../lib/format';

export default function AdminUsers() {
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, reload } = useApi(`/admin/users?role=${role}&q=${encodeURIComponent(q)}`);
  const toggle = async (u) => {
    try { await api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive }); reload(); } catch (e) { toast.error(e.message); }
  };
  return (
    <>
      <div className="page-head"><div><h1>Users</h1></div>
        <div className="row">
          <select value={role} onChange={(e) => setRole(e.target.value)} style={{ flex: '1 1 140px' }}><option value="">All roles</option><option value="traveler">Motorists</option><option value="garage">Garages</option><option value="admin">Admins</option></select>
          <input placeholder="Search email, phone or name" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px' }} />
        </div>
      </div>
      <div className="card">
        {loading && !data ? <Spinner /> : !data?.users?.length ? <Empty title="No users" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Account</th><th>Name</th><th>Role</th><th>Joined</th><th>Last login</th><th>Status</th><th /></tr></thead>
            <tbody>{data.users.map((u) => (
              <tr key={u._id}>
                <td>{u.email || '—'}<br /><small className="muted">{u.phone}</small></td><td>{u.name || '—'}</td><td><span className="badge">{u.role}</span></td>
                <td><small>{dateTime(u.createdAt)}</small></td><td><small>{dateTime(u.lastLoginAt)}</small></td>
                <td>{u.isActive ? <span className="badge ok">Active</span> : <span className="badge danger">Disabled</span>}</td>
                <td>{u.role !== 'admin' && <button className={`btn sm ${u.isActive ? 'danger' : 'ghost'}`} onClick={() => toggle(u)}>{u.isActive ? 'Disable' : 'Enable'}</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
