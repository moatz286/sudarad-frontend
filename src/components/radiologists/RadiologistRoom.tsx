import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Check, DoorOpen, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
  acceptContractInvitation,
  getMyContractInvitations,
  rejectContractInvitation,
} from '../../api/centers';
import type { ContractInvitation } from '../../api/centers';
import { centerRoomApi } from '../../api/centerRoom';
import type { CoverageInvitation, RoomLeadCenter } from '../../api/centerRoom';
import { formatDate } from '../../lib/formatters';
import { getErrorMessage } from '../../lib/utils';
import Button from '../common/Button';
import CenterRoom from '../centers/CenterRoom';

const RadiologistRoom: React.FC = () => {
  const { t } = useTranslation(['centerRoom', 'common']);
  const [invitations, setInvitations] = useState<ContractInvitation[]>([]);
  const [coverageInvitations, setCoverageInvitations] = useState<CoverageInvitation[]>([]);
  const [leadRooms, setLeadRooms] = useState<RoomLeadCenter[]>([]);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [pending, coveragePending, rooms] = await Promise.all([
        getMyContractInvitations(),
        centerRoomApi.getMyCoverageInvitations(),
        centerRoomApi.getMyLeadRooms(),
      ]);
      setInvitations(pending);
      setCoverageInvitations(coveragePending);
      setLeadRooms(rooms);
    } catch (error) {
      const message = getErrorMessage(error, t('centerRoom:radiologist.loadError'));
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async (invitation: ContractInvitation, accepted: boolean) => {
    setRespondingId(invitation.id);
    try {
      if (accepted) {
        await acceptContractInvitation(invitation.id);
      } else {
        await rejectContractInvitation(invitation.id);
      }
      setInvitations((current) => current.filter(({ id }) => id !== invitation.id));
      toast.success(
        t(accepted ? 'centerRoom:radiologist.accepted' : 'centerRoom:radiologist.rejected'),
      );
    } catch (error) {
      toast.error(getErrorMessage(error, t('centerRoom:radiologist.respondError')));
    } finally {
      setRespondingId(null);
    }
  };

  const respondToCoverage = async (
    invitation: CoverageInvitation,
    accepted: boolean,
  ) => {
    setRespondingId(invitation.id);
    try {
      if (accepted) {
        await centerRoomApi.acceptCoverageInvitation(invitation.id);
      } else {
        await centerRoomApi.rejectCoverageInvitation(invitation.id);
      }
      setCoverageInvitations((current) =>
        current.filter(({ id }) => id !== invitation.id),
      );
      toast.success(
        t(
          accepted
            ? 'centerRoom:radiologist.coverageAccepted'
            : 'centerRoom:radiologist.coverageRejected',
        ),
      );
    } catch (error) {
      toast.error(getErrorMessage(error, t('centerRoom:radiologist.respondError')));
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">
          {t('centerRoom:radiologist.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t('centerRoom:radiologist.subtitle')}
        </p>
      </header>

      <section aria-labelledby="contract-invitations-title" className="space-y-4">
        <div>
          <h2 id="contract-invitations-title" className="text-lg font-semibold text-slate-900">
            {t('centerRoom:radiologist.invitationsTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('centerRoom:radiologist.invitationsDescription')}
          </p>
        </div>

        {loading ? (
          <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
        ) : loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-rose-200 py-4 text-sm text-rose-700">
            <span>{loadError}</span>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              {t('common:actions.retry')}
            </Button>
          </div>
        ) : invitations.length === 0 ? (
          <p className="border-y border-slate-200 py-5 text-sm text-slate-500">
            {t('centerRoom:radiologist.invitationsEmpty')}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {invitations.map((invitation) => {
              const responding = respondingId === invitation.id;
              return (
                <article key={invitation.id} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <Building2 size={19} className="mt-0.5 shrink-0 text-teal-700" />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900">{invitation.center.name}</h3>
                      <p className="text-sm text-slate-600">
                        {[invitation.center.city, invitation.center.address].filter(Boolean).join(', ')}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t('centerRoom:radiologist.invitedOn', {
                          date: formatDate(invitation.createdAt),
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void respond(invitation, true)}
                      disabled={respondingId !== null}
                    >
                      <Check size={16} />
                      {responding ? t('centerRoom:radiologist.accepting') : t('centerRoom:radiologist.accept')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void respond(invitation, false)}
                      disabled={respondingId !== null}
                    >
                      <X size={16} />
                      {responding ? t('centerRoom:radiologist.rejecting') : t('centerRoom:radiologist.reject')}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="coverage-invitations-title" className="space-y-4">
        <div>
          <h2 id="coverage-invitations-title" className="text-lg font-semibold text-slate-900">
            {t('centerRoom:radiologist.coverageInvitationsTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('centerRoom:radiologist.coverageInvitationsDescription')}
          </p>
        </div>
        {loading ? (
          <div className="h-20 animate-pulse rounded-lg bg-slate-100" />
        ) : !loadError && coverageInvitations.length === 0 ? (
          <p className="border-y border-slate-200 py-5 text-sm text-slate-500">
            {t('centerRoom:radiologist.coverageInvitationsEmpty')}
          </p>
        ) : !loadError ? (
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {coverageInvitations.map((invitation) => {
              const responding = respondingId === invitation.id;
              const leadName = [
                invitation.addedBy.user.firstName,
                invitation.addedBy.user.lastName,
              ].filter(Boolean).join(' ');
              return (
                <article key={invitation.id} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <Building2 size={19} className="mt-0.5 shrink-0 text-teal-700" />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900">{invitation.center.name}</h3>
                      <p className="text-sm text-slate-600">
                        {t('centerRoom:radiologist.coverageInvitedBy', { name: leadName })}
                      </p>
                      <p className="text-sm text-slate-600">
                        {[invitation.center.city, invitation.center.address].filter(Boolean).join(', ')}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t('centerRoom:radiologist.invitedOn', {
                          date: formatDate(invitation.createdAt),
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void respondToCoverage(invitation, true)}
                      disabled={respondingId !== null}
                    >
                      <Check size={16} />
                      {responding ? t('centerRoom:radiologist.accepting') : t('centerRoom:radiologist.accept')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void respondToCoverage(invitation, false)}
                      disabled={respondingId !== null}
                    >
                      <X size={16} />
                      {responding ? t('centerRoom:radiologist.rejecting') : t('centerRoom:radiologist.reject')}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="room-lead-title" className="space-y-4">
        <div className="flex items-center gap-2">
          <DoorOpen size={19} className="text-teal-700" />
          <h2 id="room-lead-title" className="text-lg font-semibold text-slate-900">
            {t('centerRoom:radiologist.roomsTitle')}
          </h2>
        </div>
        {!loading && !loadError && leadRooms.length === 0 ? (
          <p className="border-y border-slate-200 py-5 text-sm text-slate-500">
            {t('centerRoom:radiologist.roomsEmpty')}
          </p>
        ) : (
          leadRooms.map((room) => (
            <section key={room.id} aria-label={room.name} className="space-y-3 border-t border-slate-200 pt-5">
              <h3 className="text-base font-semibold text-slate-900">{room.name}</h3>
              <CenterRoom
                centerId={room.id}
                canManage={false}
                isLead
                leadId={room.roomLeadRadiologistId}
                quota={room.contractedDailyQuota}
              />
            </section>
          ))
        )}
      </section>
    </div>
  );
};

export default RadiologistRoom;