import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  TouchableOpacity,
  DeviceEventEmitter,
} from 'react-native';

import { format, parseISO } from 'date-fns';
import { useTheme } from '@/store/ThemeContext';
import { useAuth } from '@/store/AuthContext';
import { Transaction, QuickTransaction, ThemeColors, MaterialIconName } from '@/models/types';
import Icon from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { TransactionCard } from '@/components/TransactionCard';
import { SearchBar } from '@/components/SearchBar';
import {
  deleteTransactionAsync,
  getQuickTransactions,
  insertOrUpdateTransaction,
} from '@/db/queries';
import { FlashList, FlashListRef } from '@shopify/flash-list';
import { FlashListItem } from '@/utils/dataMappers';
import { TransactionFilterSelector } from '@/components/transactions/TransactionFilterSelector';
import { TransactionDateFilterModal } from '@/components/transactions/TransactionDateFilterModal';
import { TransactionDeleteModal } from '@/components/transactions/TransactionDeleteModal';
import { TransactionQuickModal } from '@/components/transactions/TransactionQuickModal';
import { TransactionStatsModal } from '@/components/transactions/TransactionStatsModal';
import { TransactionSectionHeader } from '@/components/transactions/TransactionSectionHeader';
import { syncTransactions } from '@/services/syncService';
import { FloatingActionButton } from '@/components/FloatingActionButton';
import { common } from '@/styles/common';
import { EmptyState } from '@/components/common/EmptyState';
import { DataErrorBoundary } from '@/components/common/ErrorBoundaries';
import { SyncFeedback } from '@/components/common/SyncFeedback';
import { useTransactionFilters } from '@/hooks/useTransactionFilters';
import { useTransactionSync } from '@/hooks/useTransactionSync';
import { useToast } from '@/store/ToastContext';

import { formatCurrency } from '@/utils/formatters';
import { logger } from '@/utils/logger';
import { NativeLoadingIndicator } from '@/components/common';

interface FilterIconButtonProps {
  icon: string;
  label: string;
  isActive: boolean;
  count?: number;
  onPress: () => void;
  colors: ThemeColors;
}

const FilterIconButton = React.memo(
  ({ icon, label, isActive, count = 0, onPress, colors }: FilterIconButtonProps) => {
    return (
      <TouchableOpacity style={styles.filterItem} onPress={onPress} activeOpacity={0.7}>
        <View
          style={[
            styles.filterIconContainer,
            {
              backgroundColor: isActive ? colors.primary + '15' : colors.background,
              borderColor: isActive ? colors.primary : colors.border,
            },
          ]}
        >
          <Icon
            name={icon as MaterialIconName}
            size={20}
            color={isActive ? colors.primary : colors.textSecondary}
          />
          {isActive && count > 0 ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.card,
                },
              ]}
            >
              <Text style={styles.badgeText}>{count}</Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[
            styles.filterItemLabel,
            { color: isActive ? colors.primary : colors.textSecondary },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  },
);
FilterIconButton.displayName = 'FilterIconButton';

export default function TransactionsScreen() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const { showToast } = useToast();
  const navigation = useNavigation();
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string | string[]>>();

  const clearRouteFilterParams = useCallback(() => {
    router.setParams({
      initialSelectedCats: undefined,
      initialSelectedPayees: undefined,
      initialStartDate: undefined,
      initialEndDate: undefined,
    });
  }, [router]);

  const filters = useTransactionFilters({
    session,
    params,
    onClearParams: clearRouteFilterParams,
  });
  const { isSyncing, lastSyncTime, handleManualSync } = useTransactionSync(
    session,
    filters.loadData,
  );
  const listRef = useRef<FlashListRef<FlashListItem> | null>(null);
  const isNavigatingRef = useRef(false);

  const [deleteConfirmTx, setDeleteConfirmTx] = useState<Transaction | null>(null);

  const [quickTransactions, setQuickTransactions] = useState<QuickTransaction[]>([]);
  const [showQuickModal, setShowQuickModal] = useState(false);

  const {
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
    clearFilters,
  } = filters;

  const scrollToTop = useCallback(() => {
    if (listRef.current) {
      listRef.current.scrollToOffset({ offset: 0, animated: true });
    }
  }, []);

  const hasAnyFilter =
    !!startDate ||
    !!endDate ||
    selectedCats.length > 0 ||
    selectedPayees.length > 0 ||
    selectedGroups.length > 0;

  const [showSearchControls, setShowSearchControls] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const undoLockRef = useRef(false);
  const [, setDeleteInFlight] = useState(false);

  const visibleListData = React.useMemo(
    () =>
      hiddenIds.size === 0
        ? listData
        : listData.filter((item) => item.itemType === 'header' || !hiddenIds.has(item.id)),
    [listData, hiddenIds],
  );

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={scrollToTop}
          style={common.headerTitleContainer}
        >
          <Text style={[common.navHeaderTitle, { color: colors.text }]}>Transactions</Text>
          {lastSyncTime ? (
            <Text style={[common.navHeaderSubtitle, { color: colors.textSecondary }]}>
              Synced: {lastSyncTime}
            </Text>
          ) : null}
        </TouchableOpacity>
      ),
      headerTitleAlign: 'left',
      ...(Platform.OS === 'ios'
        ? {
            unstable_headerRightItems: () => [
              {
                // Custom item so the icon and badge update with state.
                type: 'custom' as const,
                element: (
                  <TouchableOpacity
                    onPress={() => setShowSearchControls((prev) => !prev)}
                    style={styles.headerSearchToggleBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Icon
                      name={showSearchControls ? 'search-off' : 'search'}
                      size={22}
                      color={
                        showSearchControls || hasAnyFilter || search.length > 0
                          ? colors.primary
                          : colors.text
                      }
                    />
                    {hasAnyFilter && (
                      <View style={[styles.filterBadge, { backgroundColor: colors.primary }]} />
                    )}
                  </TouchableOpacity>
                ),
              },
              {
                type: 'button' as const,
                label: 'Sync',
                icon: { type: 'sfSymbol' as const, name: 'arrow.clockwise' as const },
                variant: 'prominent' as const,
                tintColor: colors.primary,
                disabled: isSyncing,
                accessibilityLabel: 'Sync',
                onPress: handleManualSync,
              },
            ],
          }
        : {
            headerRight: () => (
              <View style={styles.headerRightRow}>
                <TouchableOpacity
                  onPress={() => setShowSearchControls((prev) => !prev)}
                  style={styles.headerSearchToggleBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Icon
                    name={showSearchControls ? 'search-off' : 'search'}
                    size={22}
                    color={
                      showSearchControls || hasAnyFilter || search.length > 0
                        ? colors.primary
                        : colors.text
                    }
                  />
                  {hasAnyFilter && (
                    <View style={[styles.filterBadge, { backgroundColor: colors.primary }]} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleManualSync}
                  style={common.headerRightBtn}
                  disabled={isSyncing}
                >
                  {isSyncing ? (
                    <NativeLoadingIndicator size="small" color={colors.primary} />
                  ) : (
                    <Icon name="refresh" size={24} color={colors.text} />
                  )}
                </TouchableOpacity>
              </View>
            ),
          }),
    });

    const sub = DeviceEventEmitter.addListener('module_refreshed', (data: { module: string }) => {
      if (data.module === 'Transactions') loadData();
    });

    const quickActionSub = DeviceEventEmitter.addListener('show_quick_transaction_modal', () => {
      logger.info('[TransactionsScreen] Quick transaction modal triggered via quick action');
      setShowQuickModal(true);
    });

    return () => {
      sub.remove();
      quickActionSub.remove();
    };
  }, [
    navigation,
    isSyncing,
    colors.text,
    colors.textSecondary,
    colors.primary,
    lastSyncTime,
    handleManualSync,
    loadData,
    scrollToTop,
    showSearchControls,
    hasAnyFilter,
    search,
  ]);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        loadData();
        loadFilterData();
        const loadQuick = async () => {
          if (session?.user?.id) {
            const qts = await getQuickTransactions(session.user.id);
            setQuickTransactions(qts);
          }
        };
        loadQuick();
      }, 0);
      return () => clearTimeout(timer);
    }, [session, loadData, loadFilterData]),
  );

  /** Re-inserts a just-deleted transaction (same id) and re-runs the sync. */
  const restoreTransaction = useCallback(
    // One revert per deletion — the toast action can otherwise fire twice.
    async (tx: Transaction, userId: string) => {
      if (undoLockRef.current) return;
      undoLockRef.current = true;
      try {
        // Optimistically show the row again instantly (0ms)
        setHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(tx.id);
          return next;
        });
        await insertOrUpdateTransaction({ ...tx, deleted: 0, sync_status: 1 }, 1);
        syncTransactions(userId, true).catch((err) =>
          logger.error('Auto-sync after undo failed', err),
        );
        DeviceEventEmitter.emit('module_refreshed', { module: 'Dashboard' });
        DeviceEventEmitter.emit('module_refreshed', { module: 'Budgets' });
        loadData();
        showToast('Transaction restored', 'success');
      } catch (err) {
        undoLockRef.current = false;
        logger.error('Failed to restore transaction', err);
        showToast('Could not restore transaction', 'error');
      }
    },
    [loadData, showToast],
  );

  const removeTransaction = useCallback(
    async (tx: Transaction, allowUndo: boolean) => {
      if (!session?.user?.id) return;
      undoLockRef.current = false;
      setDeleteInFlight(true);
      // Optimistically hide the row immediately (0ms)
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.add(tx.id);
        return next;
      });
      if (allowUndo) {
        const userId = session.user.id;
        showToast('Transaction deleted', 'success', {
          label: 'Undo',
          onPress: () => restoreTransaction(tx, userId),
        });
      }
      try {
        await deleteTransactionAsync(tx.id, session.user.id);
        syncTransactions(session.user.id, true).catch((err) =>
          logger.error('Auto-sync after deletion failed', err),
        );
        // Refresh relevant modules
        DeviceEventEmitter.emit('module_refreshed', { module: 'Dashboard' });
        DeviceEventEmitter.emit('module_refreshed', { module: 'Budgets' });
        loadData().finally(() => {
          setHiddenIds((prev) => {
            if (!prev.has(tx.id)) return prev;
            const next = new Set(prev);
            next.delete(tx.id);
            return next;
          });
        });

        if (!allowUndo) {
          showToast('Transaction deleted', 'success');
        }
      } catch (err) {
        setHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(tx.id);
          return next;
        });
        logger.error('Failed to delete transaction', err);
        showToast('Could not delete transaction', 'error');
      } finally {
        setDeleteInFlight(false);
      }
    },
    [session, loadData, showToast, restoreTransaction],
  );

  /** Swipe-left delete: removes immediately and offers an Undo toast. */
  const handleQuickDelete = useCallback(
    (tx: Transaction) => {
      removeTransaction(tx, true);
    },
    [removeTransaction],
  );

  /** Swipe-right or long-press duplicate: opens Add Transaction pre-filled with today's date. */
  const handleDuplicateTransaction = useCallback(
    (tx: Transaction) => {
      const clone: QuickTransaction = {
        id: `clone-${tx.id}`,
        name: tx.category_name || 'Duplicate',
        type: tx.type,
        amount: tx.amount,
        category_id: tx.category_id || undefined,
        payee_id: tx.payee_id || undefined,
        description: tx.description || undefined,
        user_id: tx.user_id,
        product_link: tx.product_link || undefined,
        priority: 0,
      };
      router.push({
        pathname: '/add-transaction',
        params: { quickTransaction: JSON.stringify(clone) },
      });
    },
    [router],
  );

  const handleDeleteTransaction = (tx: Transaction) => setDeleteConfirmTx(tx);

  const confirmDelete = async () => {
    if (!deleteConfirmTx) return;
    const target = deleteConfirmTx;
    setDeleteConfirmTx(null);
    await removeTransaction(target, false);
  };

  const handleEditTransaction = (tx: Transaction) => {
    router.push({
      pathname: '/add-transaction',
      params: { transaction: JSON.stringify(tx) },
    });
  };

  // Auto-scroll to top when data updates due to filter changes
  useEffect(() => {
    if (listData.length > 0) {
      const timer = setTimeout(() => {
        scrollToTop();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [
    search,
    selectedCats,
    selectedPayees,
    selectedGroups,
    startDate,
    endDate,
    scrollToTop,
    listData.length,
  ]);

  const getFilterSummaryText = () => {
    const parts: string[] = [];
    if (startDate || endDate) {
      try {
        if (startDate && endDate) {
          parts.push(
            `${format(parseISO(startDate), 'dd MMM')} - ${format(parseISO(endDate), 'dd MMM')}`,
          );
        } else if (startDate) {
          parts.push(`From ${format(parseISO(startDate), 'dd MMM')}`);
        } else if (endDate) {
          parts.push(`To ${format(parseISO(endDate), 'dd MMM')}`);
        }
      } catch {
        parts.push('Custom Dates');
      }
    }
    if (selectedCats.length > 0) {
      parts.push(`${selectedCats.length} Cat${selectedCats.length > 1 ? 's' : ''}`);
    }
    if (selectedPayees.length > 0) {
      parts.push(`${selectedPayees.length} Payee${selectedPayees.length > 1 ? 's' : ''}`);
    }
    if (selectedGroups.length > 0) {
      parts.push(`${selectedGroups.length} Group${selectedGroups.length > 1 ? 's' : ''}`);
    }
    return parts.join(' • ');
  };

  return (
    <DataErrorBoundary colors={colors} onReset={loadData}>
      <View style={[common.flex1, { backgroundColor: colors.background }]}>
        <SyncFeedback isSyncing={isSyncing} onRetry={handleManualSync} />
        {(showSearchControls || search.length > 0) && (
          <View style={styles.searchContainer}>
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Search transactions..."
              size="medium"
              onClear={() => setSearch('')}
            />
          </View>
        )}

        {showSearchControls && (
          <View style={styles.collapsibleControlsContainer}>
            {/* Modern unified 4-icon filter toolbar */}
            <View
              style={[
                styles.filterToolbar,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <FilterIconButton
                icon="calendar-today"
                label="Date"
                isActive={!!startDate || !!endDate}
                count={startDate || endDate ? 1 : 0}
                onPress={() => setShowFilterModal('Calendar')}
                colors={colors}
              />
              <FilterIconButton
                icon="category"
                label="Category"
                isActive={selectedCats.length > 0}
                count={selectedCats.length}
                onPress={() => setShowFilterModal('Category')}
                colors={colors}
              />
              <FilterIconButton
                icon="person"
                label="Payee"
                isActive={selectedPayees.length > 0}
                count={selectedPayees.length}
                onPress={() => setShowFilterModal('Payee')}
                colors={colors}
              />
              <FilterIconButton
                icon="folder"
                label="Groups"
                isActive={selectedGroups.length > 0}
                count={selectedGroups.length}
                onPress={() => setShowFilterModal('Group')}
                colors={colors}
              />
            </View>
          </View>
        )}

        {/* Net figure first, then what the active filters are — so the two
            rows read as one block instead of a number floating on its own. */}
        {hasAnyFilter && (
          <View style={styles.activeFiltersSummaryRow}>
            <Text
              style={[styles.activeFiltersText, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {getFilterSummaryText()}
            </Text>
            <TouchableOpacity
              onPress={clearFilters}
              style={[styles.clearFiltersButton, { backgroundColor: colors.primary + '15' }]}
            >
              <Text style={[styles.clearFiltersText, { color: colors.primary }]}>Clear All</Text>
            </TouchableOpacity>
          </View>
        )}

        {listData.length > 0 && hasAnyFilter && (
          <View style={styles.statsRow}>
            <TouchableOpacity
              style={[
                styles.statsPill,
                {
                  backgroundColor: colors.card,
                  borderColor: (totalFiltered >= 0 ? colors.success : colors.danger) + '40',
                },
              ]}
              onPress={loadStatsBreakdown}
            >
              <View style={styles.statsPillContent}>
                <Text
                  style={[
                    styles.statsValue,
                    { color: totalFiltered >= 0 ? colors.success : colors.danger },
                  ]}
                >
                  {totalFiltered >= 0 ? '+' : ''}
                  {formatCurrency(totalFiltered)}
                </Text>
              </View>
              <Icon name="arrow-forward-ios" size={12} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        <FlashList
          ref={listRef}
          data={visibleListData}
          renderItem={({ item }: { item: FlashListItem }) => {
            if (item.itemType === 'header') {
              return (
                <TransactionSectionHeader date={item.date} total={item.total} colors={colors} />
              );
            }
            const transaction = item as Transaction;
            return (
              <TransactionCard
                transaction={transaction}
                onEdit={handleEditTransaction}
                onDelete={handleDeleteTransaction}
                onQuickDelete={handleQuickDelete}
                onDuplicate={handleDuplicateTransaction}
                onLongPress={handleDuplicateTransaction}
                onFilterPayee={(id) => id && setSelectedPayees([id])}
                onFilterCategory={(id) => id && setSelectedCats([id])}
              />
            );
          }}
          keyExtractor={(item: FlashListItem) =>
            item.itemType === 'header' ? `h-${item.date}` : item.id
          }
          stickyHeaderIndices={stickyHeaderIndices}
          getItemType={(item: FlashListItem) => item.itemType}
          ListEmptyComponent={
            loading ? null : hasAnyFilter || search.length > 0 ? (
              <EmptyState
                icon="search-off"
                title="No matching transactions"
                subtitle={
                  search.length > 0
                    ? `Nothing found for "${search}". Try a different word or widen the date range.`
                    : 'No transactions match the current filters. Try widening the date range.'
                }
                actionLabel="Clear filters"
                onAction={clearFilters}
              />
            ) : (
              <EmptyState
                icon="receipt"
                title="No Transactions"
                subtitle="Start tracking your finances by adding your first transaction!"
                actionLabel="Add Transaction"
                onAction={() => router.push('/add-transaction')}
              />
            )
          }
          contentContainerStyle={styles.listContent}
          bounces={false}
        />

        <TransactionFilterSelector
          type="Category"
          visible={showFilterModal === 'Category'}
          onClose={() => {
            setShowFilterModal(null);
            setModalSearch('');
          }}
          categories={categories}
          payees={payees}
          tempSelectedItems={tempSelectedCats}
          setTempSelectedItems={setTempSelectedCats}
          onApply={(selected) => {
            setSelectedCats(selected);
            setShowFilterModal(null);
            setModalSearch('');
          }}
          colors={colors}
          modalSearch={modalSearch}
          setModalSearch={setModalSearch}
        />
        <TransactionFilterSelector
          type="Payee"
          visible={showFilterModal === 'Payee'}
          onClose={() => {
            setShowFilterModal(null);
            setModalSearch('');
          }}
          categories={categories}
          payees={payees}
          tempSelectedItems={tempSelectedPayees}
          setTempSelectedItems={setTempSelectedPayees}
          onApply={(selected) => {
            setSelectedPayees(selected);
            setShowFilterModal(null);
            setModalSearch('');
          }}
          colors={colors}
          modalSearch={modalSearch}
          setModalSearch={setModalSearch}
        />
        <TransactionFilterSelector
          type="Group"
          visible={showFilterModal === 'Group'}
          onClose={() => {
            setShowFilterModal(null);
            setModalSearch('');
          }}
          categories={categories}
          payees={payees}
          groups={groups}
          tempSelectedItems={tempSelectedGroups}
          setTempSelectedItems={setTempSelectedGroups}
          onApply={(selected) => {
            setSelectedGroups(selected);
            setShowFilterModal(null);
            setModalSearch('');
          }}
          colors={colors}
          modalSearch={modalSearch}
          setModalSearch={setModalSearch}
        />
        <TransactionDateFilterModal
          visible={showFilterModal === 'Calendar'}
          onClose={() => setShowFilterModal(null)}
          startDate={startDate}
          endDate={endDate}
          onApply={(start, end) => {
            setStartDate(start);
            setEndDate(end);
            setShowFilterModal(null);
          }}
          colors={colors}
        />
        <TransactionDeleteModal
          transaction={deleteConfirmTx}
          onCancel={() => setDeleteConfirmTx(null)}
          onConfirm={confirmDelete}
        />
        <TransactionQuickModal
          visible={showQuickModal}
          onClose={() => setShowQuickModal(false)}
          quickTransactions={quickTransactions}
          onSelect={(item) => {
            if (isNavigatingRef.current) return;
            isNavigatingRef.current = true;
            setShowQuickModal(false);
            router.push({
              pathname: '/add-transaction',
              params: { quickTransaction: JSON.stringify(item) },
            });
            setTimeout(() => {
              isNavigatingRef.current = false;
            }, 500);
          }}
        />

        <TouchableOpacity
          style={[
            styles.quickFab,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
          onPress={() => setShowQuickModal(true)}
          activeOpacity={0.8}
        >
          <Icon name="bolt" size={26} color={colors.primary} />
        </TouchableOpacity>
        <FloatingActionButton
          onPress={() => {
            if (isNavigatingRef.current) return;
            isNavigatingRef.current = true;
            router.push('/add-transaction');
            setTimeout(() => {
              isNavigatingRef.current = false;
            }, 500);
          }}
          iconName="add"
          backgroundColor={colors.primary}
          style={styles.fab}
          iconSize={32}
        />

        <TransactionStatsModal
          visible={showStatsModal}
          onClose={() => setShowStatsModal(false)}
          statsBreakdown={statsBreakdown}
          loadingStats={loadingStats}
        />
      </View>
    </DataErrorBoundary>
  );
}

const styles = StyleSheet.create({
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  filterToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1.5,
    marginHorizontal: 16,
    marginVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  filterItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  filterItemLabel: {
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  badgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#fff',
    textAlign: 'center',
  },
  activeFiltersSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  activeFiltersText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  clearFiltersButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  clearFiltersText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: Platform.OS === 'ios' ? 180 : 120,
  },
  statsRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    alignItems: 'flex-end',
  },
  statsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 12,
  },
  statsPillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statsValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: Platform.OS === 'ios' ? 4 : 0,
  },
  headerSearchToggleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  collapsibleControlsContainer: {
    marginBottom: 4,
  },
  quickFab: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 164 : 88,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 99,
  },
  fab: {
    bottom: Platform.OS === 'ios' ? 96 : 20,
    right: 20,
  },
});
