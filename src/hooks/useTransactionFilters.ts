import { useState, useCallback, useEffect } from 'react';
import { Session } from '@supabase/supabase-js';
import { Category, Payee, MonthlyStatsBreakdown, TransactionGroup } from '../models/types';
import {
  fetchTransactions,
  fetchTransactionFilterData,
  fetchStatsBreakdown,
} from '../services/transactionService';
import { FlashListItem } from '../utils/dataMappers';
import { logger } from '../utils/logger';

// Route params can arrive as a string array or as a JSON-encoded string.
const normalizeStringArray = (value: unknown): string[] | undefined => {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      // Not JSON, treat it as one plain value.
    }
    return [trimmed];
  }
  return undefined;
};

interface UseTransactionFiltersProps {
  session: Session | null;
  params:
    | {
        initialSelectedCats?: string[];
        initialSelectedPayees?: string[];
        initialStartDate?: string | null;
        initialEndDate?: string | null;
      }
    | undefined;
}

export const useTransactionFilters = ({ session, params }: UseTransactionFiltersProps) => {
  const [loading, setLoading] = useState(true);
  const [listData, setListData] = useState<FlashListItem[]>([]);
  const [stickyHeaderIndices, setStickyHeaderIndices] = useState<number[]>([]);
  const [totalFiltered, setTotalFiltered] = useState(0);

  const [showStatsModal, setShowStatsModal] = useState(false);
  const [statsBreakdown, setStatsBreakdown] = useState<MonthlyStatsBreakdown[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [selectedPayees, setSelectedPayees] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [tempSelectedCats, setTempSelectedCats] = useState<string[]>([]);
  const [tempSelectedPayees, setTempSelectedPayees] = useState<string[]>([]);
  const [tempSelectedGroups, setTempSelectedGroups] = useState<string[]>([]);

  const [categories, setCategories] = useState<Category[]>([]);
  const [payees, setPayees] = useState<Payee[]>([]);
  const [groups, setGroups] = useState<TransactionGroup[]>([]);
  const [showFilterModal, setShowFilterModal] = useState<
    'Category' | 'Payee' | 'Group' | 'Calendar' | null
  >(null);
  const [modalSearch, setModalSearch] = useState('');

  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);

  const loadFilterData = useCallback(async () => {
    if (!session?.user?.id) return;
    const {
      categories: cats,
      payees: p,
      groups: g,
    } = await fetchTransactionFilterData(session.user.id);
    setCategories(cats);
    setPayees(p);
    setGroups(g);
  }, [session]);

  const loadData = useCallback(async () => {
    if (!session?.user?.id) {
      setLoading(false);
      return;
    }

    const {
      listData: data,
      stickyHeaderIndices: indices,
      totalFiltered: total,
    } = await fetchTransactions({
      userId: session.user.id,
      search,
      selectedCats,
      selectedPayees,
      selectedGroups,
      startDate,
      endDate,
    });

    setListData(data);
    setStickyHeaderIndices(indices);
    setTotalFiltered(total);
    setLoading(false);
  }, [session, search, selectedCats, selectedPayees, selectedGroups, startDate, endDate]);

  const loadStatsBreakdown = async () => {
    if (!session?.user?.id) return;
    setLoadingStats(true);
    setShowStatsModal(true);
    try {
      const stats = await fetchStatsBreakdown(
        session.user.id,
        selectedCats,
        selectedPayees,
        selectedGroups,
        search,
      );
      setStatsBreakdown(stats);
    } catch (e) {
      logger.error('Error loading stats breakdown:', e);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (params?.initialStartDate) setStartDate(params.initialStartDate);
      if (params?.initialEndDate) setEndDate(params.initialEndDate);
      const initialCats = normalizeStringArray(params?.initialSelectedCats);
      if (initialCats) {
        setSelectedCats(initialCats);
        setTempSelectedCats(initialCats);
      }
      const initialPayees = normalizeStringArray(params?.initialSelectedPayees);
      if (initialPayees) {
        setSelectedPayees(initialPayees);
        setTempSelectedPayees(initialPayees);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [params]);

  useEffect(() => {
    const timeout = setTimeout(loadData, 300);
    return () => clearTimeout(timeout);
  }, [loadData]);

  useEffect(() => {
    if (!showFilterModal) {
      const timer = setTimeout(() => {
        setModalSearch('');
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [showFilterModal]);

  const handleFilterCategory = (catId: string) => {
    setSelectedCats([catId]);
    setTempSelectedCats([catId]);
    setSearch('');
  };

  const handleFilterPayee = (payeeId: string | null) => {
    if (payeeId) {
      setSelectedPayees([payeeId]);
      setTempSelectedPayees([payeeId]);
      setSearch('');
    }
  };

  const clearFilters = useCallback(() => {
    setSearch('');
    setSelectedCats([]);
    setSelectedPayees([]);
    setSelectedGroups([]);
    setTempSelectedCats([]);
    setTempSelectedPayees([]);
    setTempSelectedGroups([]);
    setStartDate(null);
    setEndDate(null);
  }, []);

  return {
    loading,
    listData,
    stickyHeaderIndices,
    totalFiltered,
    showStatsModal,
    setShowStatsModal,
    statsBreakdown,
    loadingStats,
    search,
    setSearch,
    selectedCats,
    setSelectedCats,
    selectedPayees,
    setSelectedPayees,
    selectedGroups,
    setSelectedGroups,
    tempSelectedCats,
    setTempSelectedCats,
    tempSelectedPayees,
    setTempSelectedPayees,
    tempSelectedGroups,
    setTempSelectedGroups,
    categories,
    payees,
    groups,
    showFilterModal,
    setShowFilterModal,
    modalSearch,
    setModalSearch,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    loadFilterData,
    loadData,
    loadStatsBreakdown,
    handleFilterCategory,
    handleFilterPayee,
    clearFilters,
  };
};
