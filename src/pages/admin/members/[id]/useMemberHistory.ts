import { useEffect, useState } from 'react';

import { getMemberHistory } from '@/services/member';
import type { PaginatedCollection } from '@/types/api';
import type { MemberHistoryFilters, MemberHistoryItem, MemberHistoryQuery } from '@/types/member';
import { errorMessage } from '@/utils/error';

export const EMPTY_HISTORY_FILTERS: MemberHistoryFilters = { search: '', status: '', dateFrom: '', dateTo: '' };

export const useMemberHistory = (memberId: string | undefined, refreshKey: number) => {
    const [query, setQuery] = useState<MemberHistoryQuery>({ ...EMPTY_HISTORY_FILTERS, page: 1, perPage: 25 });
    const [result, setResult] = useState<PaginatedCollection<MemberHistoryItem> | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        if (!memberId) return;

        let ignore = false;
        setIsLoading(true);
        setError(null);

        getMemberHistory(memberId, query)
            .then(({ data }) => {
                if (ignore) return;
                if (query.page > data.meta.lastPage) {
                    setQuery((current) => ({ ...current, page: data.meta.lastPage }));
                    return;
                }
                setResult(data);
                setIsLoading(false);
            })
            .catch((failure: unknown) => {
                if (ignore) return;
                setError(errorMessage(failure));
                setIsLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [memberId, query, refreshKey, retry]);

    return {
        query,
        result,
        error,
        isLoading,
        applyFilters: (filters: MemberHistoryFilters) => setQuery((current) => ({ ...current, ...filters, search: filters.search.trim(), page: 1 })),
        goToPage: (page: number) => setQuery((current) => ({ ...current, page })),
        setPerPage: (perPage: number) => setQuery((current) => ({ ...current, perPage, page: 1 })),
        reload: () => setRetry((value) => value + 1),
    };
};
