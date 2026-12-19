import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';

import { StatusBadge } from '@/components/molecules/status-badge';
import { TablePagination } from '@/components/molecules/table-pagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { MEMBER_HISTORY_TONES } from '@/constants/member';
import { formatHistoryDate } from '@/utils/date';

import { usePageContext } from '../_context';
import { EMPTY_HISTORY_FILTERS } from '../useMemberHistory';

export const MemberHistory = () => {
    const { history } = usePageContext();
    const { query, result, error, isLoading, applyFilters } = history;
    const [draft, setDraft] = useState(EMPTY_HISTORY_FILTERS);
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const activeFilters = [query.search, query.status, query.dateFrom || query.dateTo].filter(Boolean).length;

    return (
        <section className="border-border bg-card overflow-hidden rounded-lg border" data-test-id="member_detail_history">
            <header className="flex items-center justify-between gap-3 px-5 py-3">
                <h2 className="font-semibold">Riwayat kegiatan</h2>
                <Popover
                    open={isFilterOpen}
                    onOpenChange={(open) => {
                        if (open) setDraft(query);
                        setIsFilterOpen(open);
                    }}
                >
                    <PopoverTrigger asChild>
                        <Button type="button" variant="outline" data-test-id="member_history_filter_button">
                            <SlidersHorizontal className="size-4" aria-hidden="true" />
                            Filter
                            {activeFilters > 0 && (
                                <span
                                    className="bg-primary text-primary-foreground min-w-5 rounded-full px-1.5 text-xs"
                                    aria-label={`${activeFilters} filter aktif`}
                                >
                                    {activeFilters}
                                </span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        align="end"
                        aria-label="Filter riwayat kegiatan"
                        className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[var(--radix-popover-content-available-width)] overflow-y-auto p-4"
                        data-test-id="member_history_filter_popover"
                    >
                        <form
                            className="grid gap-3"
                            data-test-id="member_history_filters"
                            onSubmit={(event) => {
                                event.preventDefault();
                                applyFilters(draft);
                                setIsFilterOpen(false);
                            }}
                        >
                            <div className="grid gap-1.5">
                                <Label htmlFor="history-search">Judul kegiatan</Label>
                                <Input
                                    id="history-search"
                                    type="search"
                                    placeholder="Cari judul kegiatan"
                                    value={draft.search}
                                    maxLength={255}
                                    onChange={(event) => setDraft({ ...draft, search: event.target.value })}
                                    data-test-id="member_history_search"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="history-status">Status</Label>
                                <NativeSelect
                                    id="history-status"
                                    value={draft.status}
                                    onChange={(event) => setDraft({ ...draft, status: event.target.value })}
                                    data-test-id="member_history_status"
                                >
                                    <option value="">Semua status</option>
                                    <option value="registered">Terdaftar</option>
                                    <option value="present">Hadir</option>
                                    <option value="absent">Tidak hadir</option>
                                </NativeSelect>
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="history-from">Dari tanggal</Label>
                                <Input
                                    id="history-from"
                                    type="date"
                                    value={draft.dateFrom}
                                    max={draft.dateTo || undefined}
                                    onChange={(event) => setDraft({ ...draft, dateFrom: event.target.value })}
                                    data-test-id="member_history_date_from"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="history-to">Sampai tanggal</Label>
                                <Input
                                    id="history-to"
                                    type="date"
                                    value={draft.dateTo}
                                    min={draft.dateFrom || undefined}
                                    onChange={(event) => setDraft({ ...draft, dateTo: event.target.value })}
                                    data-test-id="member_history_date_to"
                                />
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                                <Button type="submit" data-test-id="member_history_apply">
                                    Terapkan
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    data-test-id="member_history_reset"
                                    onClick={() => {
                                        applyFilters(EMPTY_HISTORY_FILTERS);
                                        setIsFilterOpen(false);
                                    }}
                                >
                                    Atur ulang
                                </Button>
                            </div>
                        </form>
                    </PopoverContent>
                </Popover>
            </header>
            {isLoading ? (
                <p role="status" className="text-muted-foreground border-border border-t px-5 py-6 text-sm">
                    Memuat riwayat kegiatan…
                </p>
            ) : error ? (
                <div className="border-border border-t px-5 py-6">
                    <p role="alert" className="text-destructive mb-3 text-sm">
                        {error}
                    </p>
                    <Button type="button" variant="outline" onClick={history.reload} data-test-id="member_history_retry">
                        Coba lagi
                    </Button>
                </div>
            ) : !result?.items.length ? (
                <p className="text-muted-foreground border-border border-t px-5 py-6 text-sm" data-test-id="member_detail_history_empty">
                    {activeFilters > 0 ? 'Tidak ada kegiatan yang cocok dengan filter.' : 'Belum ikut kegiatan apa pun.'}
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-sm">
                        <thead className="bg-secondary/60 text-left">
                            <tr>
                                <th className="px-5 py-2.5 font-semibold">Kegiatan</th>
                                <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                                <th className="py-2.5 pr-5 pl-3 font-semibold">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {result.items.map((item) => (
                                <tr key={item.eventId} className="border-border border-t" data-test-id={`member_detail_history_row_${item.eventId}`}>
                                    <td className="px-5 py-3">{item.title}</td>
                                    <td className="px-3 py-3">{item.startsAt ? formatHistoryDate(item.startsAt) : '-'}</td>
                                    <td className="py-3 pr-5 pl-3">
                                        <StatusBadge
                                            tone={MEMBER_HISTORY_TONES[item.status.value]}
                                            label={item.status.label}
                                            data-test-id={`member_detail_history_badge_${item.eventId}`}
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {result && !error && (
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm">
                    <span className="sr-only">{result.meta.total} kegiatan</span>
                    <TablePagination
                        total={result.meta.total}
                        perPage={query.perPage}
                        onPerPageChange={history.setPerPage}
                        currentPage={result.meta.currentPage}
                        lastPage={result.meta.lastPage}
                        isLoading={isLoading}
                        onPageChange={history.goToPage}
                        data-test-id="member_history_pagination"
                    />
                </footer>
            )}
        </section>
    );
};
