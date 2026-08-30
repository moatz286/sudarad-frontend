import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Stethoscope, Clock, CheckCircle } from 'lucide-react';
import { registrarApi } from '../../api/registrars';
import type { RegistrarCase, RegistrarProfile } from '../../api/registrars';
import Button from '../common/Button';
import { useAuth } from '../../hooks/useAuth';

/** Small labeled stat tile used across the registrar dashboard; purely presentational. */
const StatCard: React.FC<{ label: string; value: number; icon: React.ReactNode; color: string }> = ({
  label, value, icon, color,
}) => (
  <div className="bg-slate-100 rounded-xl border border-slate-200 p-5 flex items-center gap-4">
    <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>{icon}</div>
    <div>
      <p className="text-2xl font-bold text-slate-800">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  </div>
);

/**
 * Landing dashboard for a registrar (trainee): their teaching profile and
 * assigned case counts. Profile and cases fetch independently with their own
 * `.catch(() => ...)` fallbacks, so a registrar with no profile yet (or a
 * transient fetch failure) still sees the cases list, and vice versa.
 */
const RegistrarDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<RegistrarProfile | null>(null);
  const [cases, setCases] = useState<RegistrarCase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      registrarApi.getMyProfile().catch(() => null),
      registrarApi.getMyCases().catch(() => []),
    ]).then(([p, c]) => {
      setProfile(p);
      setCases(c as RegistrarCase[]);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const pending = cases.filter(c => c.study.status === 'PENDING' || c.study.status === 'IN_PROGRESS');
  const completed = cases.filter(c => c.study.status === 'COMPLETED');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Welcome, Dr. {user?.firstName} {user?.lastName}
        </h1>
        {profile?.institution && (
          <p className="text-slate-500 text-sm mt-1">{profile.institution}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Assigned Cases"
          value={cases.length}
          icon={<Stethoscope size={22} className="text-blue-600" />}
          color="bg-blue-50"
        />
        <StatCard
          label="In Progress"
          value={pending.length}
          icon={<Clock size={22} className="text-amber-600" />}
          color="bg-amber-50"
        />
        <StatCard
          label="Completed"
          value={completed.length}
          icon={<CheckCircle size={22} className="text-green-600" />}
          color="bg-green-50"
        />
      </div>

      <div className="bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">My Assigned Cases</h2>
          <Button
            variant="link"
            onClick={() => navigate('/registrar/cases')}
            className="text-sm text-blue-600 hover:underline"
          >
            View all
          </Button>
        </div>
        {cases.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <FileText size={36} className="mx-auto mb-3 opacity-40" />
            <p>No cases assigned yet. Your specialist will assign cases to you.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                <tr>
                  <th className="px-5 py-3 text-start">Patient</th>
                  <th className="px-5 py-3 text-start">Modality</th>
                  <th className="px-5 py-3 text-start">Center</th>
                  <th className="px-5 py-3 text-start">Status</th>
                  <th className="px-5 py-3 text-start">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cases.slice(0, 5).map(c => (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3 font-medium text-slate-800">{c.study.patientName}</td>
                    <td className="px-5 py-3 text-slate-600">{c.study.modality}</td>
                    <td className="px-5 py-3 text-slate-500">{c.study.center?.name ?? '—'}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        c.study.status === 'COMPLETED'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {c.study.status}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <Button
                        variant="link"
                        onClick={() => navigate(`/registrar/cases/${c.studyId}`)}
                        className="text-blue-600 hover:underline text-xs"
                      >
                        Write report
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            <div className="divide-y divide-slate-100 sm:hidden">
              {cases.slice(0, 5).map(c => (
                <div key={c.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate font-medium text-slate-800">{c.study.patientName}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      c.study.status === 'COMPLETED'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {c.study.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{c.study.modality}</span>
                      <span>{c.study.center?.name ?? '—'}</span>
                    </div>
                    <Button
                      variant="link"
                      onClick={() => navigate(`/registrar/cases/${c.studyId}`)}
                      className="shrink-0 text-blue-600 hover:underline text-xs"
                    >
                      Write report
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RegistrarDashboard;
