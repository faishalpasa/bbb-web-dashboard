import { useNavigate, useParams } from '@tanstack/react-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { toast } from '@/components/ui/toast';
import { ROUTES } from '@/constants/route';
import { deleteMember, getMember, postActivateMember, postDeactivateMember, postMemberResetPassword, putMemberNote } from '@/services/member';
import type { LoadFailure } from '@/types/api';
import type { MemberDetail } from '@/types/member';
import { errorMessage, toLoadFailure } from '@/utils/error';

import { useMemberHistory } from './useMemberHistory';

type StatusDialog = 'deactivate' | 'activate' | null;

interface PageContextValue {
    member: MemberDetail | null;
    history: ReturnType<typeof useMemberHistory>;
    failure: LoadFailure | null;
    isLoading: boolean;
    note: string;
    noteMessage: { tone: 'success' | 'error'; text: string } | null;
    isSavingNote: boolean;
    resetMessage: { tone: 'success' | 'error'; text: string } | null;
    isSendingReset: boolean;
    statusDialog: StatusDialog;
    statusError: string | null;
    isChangingStatus: boolean;
    isDeleteOpen: boolean;
    deleteError: string | null;
    isDeleting: boolean;
    setNote: (value: string) => void;
    saveNote: () => Promise<void>;
    sendResetPassword: () => Promise<void>;
    openStatusDialog: (dialog: Exclude<StatusDialog, null>) => void;
    closeStatusDialog: () => void;
    confirmStatusChange: () => Promise<void>;
    openDelete: () => void;
    closeDelete: () => void;
    confirmDelete: () => Promise<void>;
    reload: () => void;
}

const PageContext = createContext<PageContextValue | null>(null);

export const PageContextProvider = ({ children }: PropsWithChildren) => {
    const { memberId } = useParams({ strict: false });
    const navigate = useNavigate();
    const [member, setMember] = useState<MemberDetail | null>(null);
    const [historyVersion, setHistoryVersion] = useState(0);
    const [failure, setFailure] = useState<LoadFailure | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [note, setNote] = useState('');
    const [noteMessage, setNoteMessage] = useState<PageContextValue['noteMessage']>(null);
    const [isSavingNote, setIsSavingNote] = useState(false);
    const [resetMessage, setResetMessage] = useState<PageContextValue['resetMessage']>(null);
    const [isSendingReset, setIsSendingReset] = useState(false);
    const [statusDialog, setStatusDialog] = useState<StatusDialog>(null);
    const [statusError, setStatusError] = useState<string | null>(null);
    const [isChangingStatus, setIsChangingStatus] = useState(false);
    const [isDeleteOpen, setDeleteOpen] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [reloadToken, setReloadToken] = useState(0);
    const history = useMemberHistory(member?.id, reloadToken + historyVersion);

    useEffect(() => {
        if (!memberId) return;

        const load = async () => {
            setIsLoading(true);
            setFailure(null);

            try {
                const response = await getMember(memberId);

                setMember(response.data);
                setNote(response.data.note);
            } catch (error) {
                setFailure(toLoadFailure(error));
            } finally {
                setIsLoading(false);
            }
        };

        void load();
    }, [memberId, reloadToken]);

    const saveNote = useCallback(async () => {
        if (!memberId) return;

        setIsSavingNote(true);
        setNoteMessage(null);

        try {
            const response = await putMemberNote(memberId, note);

            setNote(response.data.note);
            setNoteMessage({ tone: 'success', text: 'Catatan disimpan.' });
        } catch (error) {
            setNoteMessage({ tone: 'error', text: errorMessage(error) });
        } finally {
            setIsSavingNote(false);
        }
    }, [memberId, note]);

    const sendResetPassword = useCallback(async () => {
        if (!memberId) return;

        setIsSendingReset(true);
        setResetMessage(null);

        try {
            const response = await postMemberResetPassword(memberId);

            setResetMessage({ tone: 'success', text: `Link reset password dikirim ke ${response.data.email}.` });
        } catch (error) {
            setResetMessage({ tone: 'error', text: errorMessage(error) });
        } finally {
            setIsSendingReset(false);
        }
    }, [memberId]);

    const confirmStatusChange = useCallback(async () => {
        if (!memberId || !statusDialog) return;

        setIsChangingStatus(true);
        setStatusError(null);

        try {
            const response = statusDialog === 'deactivate' ? await postDeactivateMember(memberId) : await postActivateMember(memberId);

            setMember(response.data);
            setStatusDialog(null);
            setHistoryVersion((value) => value + 1);
            toast.add({ type: 'success', title: statusDialog === 'activate' ? 'Member diaktifkan kembali.' : 'Member dinonaktifkan.' });
        } catch (error) {
            setStatusError(errorMessage(error));
        } finally {
            setIsChangingStatus(false);
        }
    }, [memberId, statusDialog]);

    const confirmDelete = useCallback(async () => {
        if (!memberId || isDeleting) return;

        setIsDeleting(true);
        setDeleteError(null);

        try {
            await deleteMember(memberId);
            toast.add({ type: 'success', title: 'Member dihapus permanen. Email dan nomor WhatsApp-nya bisa dipakai lagi.' });
            void navigate({ to: ROUTES.members });
        } catch (error) {
            setDeleteError(errorMessage(error));
        } finally {
            setIsDeleting(false);
        }
    }, [memberId, isDeleting, navigate]);

    const value = useMemo<PageContextValue>(
        () => ({
            member,
            history,
            failure,
            isLoading,
            note,
            noteMessage,
            isSavingNote,
            resetMessage,
            isSendingReset,
            statusDialog,
            statusError,
            isChangingStatus,
            isDeleteOpen,
            deleteError,
            isDeleting,
            setNote,
            saveNote,
            sendResetPassword,
            openStatusDialog: (dialog) => {
                setStatusError(null);
                setStatusDialog(dialog);
            },
            closeStatusDialog: () => setStatusDialog(null),
            confirmStatusChange,
            openDelete: () => {
                setDeleteError(null);
                setDeleteOpen(true);
            },
            closeDelete: () => setDeleteOpen(false),
            confirmDelete,
            reload: () => setReloadToken((token) => token + 1),
        }),
        [
            member,
            history,
            failure,
            isLoading,
            note,
            noteMessage,
            isSavingNote,
            resetMessage,
            isSendingReset,
            statusDialog,
            statusError,
            isChangingStatus,
            isDeleteOpen,
            deleteError,
            isDeleting,
            saveNote,
            sendResetPassword,
            confirmStatusChange,
            confirmDelete,
        ],
    );

    return <PageContext.Provider value={value}>{children}</PageContext.Provider>;
};

export const usePageContext = (): PageContextValue => {
    const context = useContext(PageContext);

    if (!context) throw new Error('usePageContext harus digunakan di dalam PageContextProvider.');

    return context;
};
