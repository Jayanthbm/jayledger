import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Keyboard,
  ScrollView,
  DeviceEventEmitter,
  Linking,
} from 'react-native';
import { useTheme } from '@/store/ThemeContext';
import { useAuth } from '@/store/AuthContext';
import { useToast } from '@/store/ToastContext';
import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Icon from '@expo/vector-icons/MaterialIcons';
import { NativeDatePicker } from '@/components/common/NativeDatePicker';
import { format } from 'date-fns';
import {
  getCategories,
  getPayees,
  insertOrUpdateTransaction,
  getTransactionGroups,
  getRecentTransactions,
} from '@/db/queries';
import { getSmartSuggestions, findRecentDuplicate } from '@/utils/transactionHelpers';
import { formatCurrency } from '@/utils/formatters';
import { BottomSheet } from '@/components/BottomSheet';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Category, Payee, Transaction, TransactionGroup, QuickTransaction } from '@/models/types';
import { generateUUID } from '@/utils/commonUtils';
import { syncTransactions } from '@/services/syncService';
import { checkBudgetThresholds } from '@/services/budgetService';
import { common } from '@/styles/common';
import { validateTransaction } from '@/utils/validators';
import { useTransactionDateTime } from '@/hooks/useTransactionDateTime';
import { TransactionFormFields } from '@/components/transactions/TransactionFormFields';
import { TransactionSelectorRow } from '@/components/transactions/TransactionSelectorRow';
import { ItemSelectorModal } from '@/components/transactions/ItemSelectorModal';
import { TransactionLocationEditRow } from '@/components/transactions/TransactionLocationEditRow';
import { LocationEditSheet } from '@/components/transactions/LocationEditSheet';
import { logger } from '@/utils/logger';
import { NativeLoadingIndicator } from '@/components/common';

export default function AddTransactionScreen() {
  useKeepAwake();
  const { colors } = useTheme();
  const { session } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ transaction?: string; quickTransaction?: string }>();
  const editTx = useMemo(
    () => (params.transaction ? (JSON.parse(params.transaction) as Transaction) : undefined),
    [params.transaction],
  );
  const quickTx = useMemo(
    () =>
      params.quickTransaction
        ? (JSON.parse(params.quickTransaction) as QuickTransaction)
        : undefined,
    [params.quickTransaction],
  );
  const { showToast } = useToast();

  const [amount, setAmount] = useState(editTx ? editTx.amount.toString() : '');
  const [description, setDescription] = useState(editTx ? editTx.description || '' : '');
  const [type, setType] = useState<'Expense' | 'Income'>(
    editTx ? (editTx.type as 'Expense' | 'Income') : 'Expense',
  );
  const [productLink, setProductLink] = useState(editTx ? editTx.product_link || '' : '');
  const [includeLocation, setIncludeLocation] = useState(!editTx);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(
    editTx?.latitude && editTx?.longitude
      ? { latitude: editTx.latitude, longitude: editTx.longitude }
      : null,
  );
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [locationSource, setLocationSource] = useState<'Current' | 'Last Known' | null>(
    editTx?.latitude && editTx?.longitude ? 'Last Known' : null,
  );
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const { date, setDate } = useTransactionDateTime(
    editTx ? new Date(editTx.transaction_timestamp) : new Date(),
  );

  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedPayee, setSelectedPayee] = useState<Payee | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<TransactionGroup | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [payees, setPayees] = useState<Payee[]>([]);
  const [groups, setGroups] = useState<TransactionGroup[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [showModal, setShowModal] = useState<'Category' | 'Payee' | 'Group' | null>(null);
  const [modalSearch, setModalSearch] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Reset search when modal opens/closes
    if (!showModal) {
      const timer = setTimeout(() => {
        setModalSearch('');
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [showModal]);

  useEffect(() => {
    const loadData = async () => {
      if (!session?.user?.id) return;
      const [cats, p, g, recent] = await Promise.all([
        getCategories(session.user.id),
        getPayees(session.user.id),
        getTransactionGroups(session.user.id),
        getRecentTransactions(session.user.id, 300),
      ]);
      setCategories(cats);
      setPayees(p);
      setGroups(g);
      setRecentTransactions(recent);

      if (editTx) {
        const cat = cats.find((c) => c.id === editTx.category_id);
        if (cat) setSelectedCategory(cat);

        if (editTx.payee_id) {
          const payee = p.find((pay) => pay.id === editTx.payee_id);
          if (payee) setSelectedPayee(payee);
        }

        if (editTx.group_id) {
          const group = g.find((grp) => grp.id === editTx.group_id);
          if (group) setSelectedGroup(group);
        }
      } else if (quickTx) {
        setType(quickTx.type as 'Expense' | 'Income');
        if (quickTx.amount) setAmount(quickTx.amount.toString());
        if (quickTx.description) setDescription(quickTx.description);

        if (quickTx.category_id) {
          const cat = cats.find((c) => c.id === quickTx.category_id);
          if (cat) setSelectedCategory(cat);
        }
        if (quickTx.payee_id) {
          const payee = p.find((pay) => pay.id === quickTx.payee_id);
          if (payee) setSelectedPayee(payee);
        }
      } else {
        const genCat = cats.find((c) => c.name.toLowerCase() === 'general');
        if (genCat) setSelectedCategory(genCat);
      }
    };
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [session, editTx, quickTx]);

  useEffect(() => {
    // Apply default categories when type changes (only for new transactions and non-quick-tx)
    if (!editTx && !quickTx && categories.length > 0) {
      const timer = setTimeout(() => {
        if (type === 'Income') {
          const salCat = categories.find((c) => c.name.toLowerCase() === 'salary');
          if (salCat) setSelectedCategory(salCat);
        } else {
          const genCat = categories.find((c) => c.name.toLowerCase() === 'general');
          if (genCat) setSelectedCategory(genCat);
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [type, editTx, categories, quickTx]);

  const fetchLocation = useCallback(async () => {
    setFetchingLocation(true);
    let lastKnownUsed = false;

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showToast('Permission to access location was denied', 'error');
        setIncludeLocation(false);
        return;
      }

      // Phase 1: Try to get last known position immediately (fast fallback)
      try {
        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (lastKnown) {
          setLocation({
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          });
          setLocationSource('Last Known');
          setIncludeLocation(true);
          lastKnownUsed = true;
        }
      } catch (e) {
        logger.error('Last known position error:', e);
      }

      // Phase 2: Progressive Accuracy Strategy
      const accuracies = [
        { level: Location.Accuracy.High, timeout: 10000, name: 'High' },
        { level: Location.Accuracy.Balanced, timeout: 10000, name: 'Medium' },
        { level: Location.Accuracy.Low, timeout: 5000, name: 'Low' },
      ];

      let success = false;
      for (const config of accuracies) {
        try {
          const locationPromise = Location.getCurrentPositionAsync({
            accuracy: config.level,
          });

          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Timed out at ${config.name}`)), config.timeout),
          );

          const loc = await Promise.race([locationPromise, timeoutPromise]);
          setLocation({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
          setLocationSource('Current');
          setIncludeLocation(true);
          success = true;
          break; // Stop once we have a fresh fix
        } catch {
          logger.warn(`Failed with ${config.name} accuracy, trying next...`);
        }
      }

      if (!success && !lastKnownUsed) {
        showToast('Failed to get current location. Please try again.', 'error');
        setIncludeLocation(false);
        setLocation(null);
        setLocationSource(null);
      }
    } catch (error) {
      logger.error('Critical location error:', error);
      showToast('Location services error', 'error');
      setIncludeLocation(false);
      setLocation(null);
      setLocationSource(null);
    } finally {
      setFetchingLocation(false);
    }
  }, [showToast]);

  const handleOpenMaps = useCallback(() => {
    if (location) {
      const url = `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
      Linking.openURL(url).catch((err) => {
        logger.error('Error opening Google Maps:', err);
        showToast('Could not open map', 'error');
      });
    }
  }, [location, showToast]);

  useEffect(() => {
    if (!editTx && includeLocation) {
      const timer = setTimeout(() => {
        fetchLocation();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [editTx, includeLocation, fetchLocation]);

  const handleLocationToggle = async () => {
    if (!includeLocation) {
      await fetchLocation();
    } else {
      setIncludeLocation(false);
      setLocation(null);
      setLocationSource(null);
    }
  };

  const handleManualLocationUpdate = (latitude: number, longitude: number) => {
    setLocation({ latitude, longitude });
    setLocationSource('Current');
    showToast('Location updated manually', 'success');
  };

  const handleRemoveLocation = () => {
    setLocation(null);
    setLocationSource(null);
    showToast('Location removed', 'info');
  };

  const handleSave = async () => {
    if (!session?.user?.id) return;

    const validation = validateTransaction({
      amount,
      description,
      categoryId: selectedCategory?.id || '',
    });

    if (!validation.valid || !selectedCategory) {
      // Find the first error and display it
      const firstErrorKey = Object.keys(validation.errors)[0];
      showToast(firstErrorKey ? validation.errors[firstErrorKey] : 'Category is required', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const txId = editTx?.id || generateUUID();
      const newTx: Transaction = {
        id: txId,
        amount: parseFloat(amount),
        description: description,
        transaction_timestamp: date.toISOString(),
        date: format(date, 'yyyy-MM-dd'),
        category_id: selectedCategory.id,
        category_name: selectedCategory.name,
        category_icon: selectedCategory.icon,
        category_app_icon: selectedCategory.app_icon,
        payee_id: selectedPayee?.id || null,
        payee_name: selectedPayee?.name || null,
        payee_logo: selectedPayee?.logo || null,
        group_id: selectedGroup?.id || null,
        group_name: selectedGroup?.name || null,
        type: type,
        user_id: session.user.id,
        product_link: productLink.trim() || null,
        latitude: location?.latitude || null,
        longitude: location?.longitude || null,
        created_at: editTx?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
        sync_status: 1,
        tid: editTx?.tid || 0,
      };

      await insertOrUpdateTransaction(newTx, 1);
      if (type === 'Expense') {
        checkBudgetThresholds(session.user.id, date).catch((err) =>
          logger.warn('[BudgetService] Threshold check failed', err),
        );
      }
      syncTransactions(session.user.id, true).catch((err) =>
        logger.error('Background sync failed', err),
      );

      DeviceEventEmitter.emit('module_refreshed', { module: 'Transactions' });
      DeviceEventEmitter.emit('module_refreshed', { module: 'Dashboard' });
      DeviceEventEmitter.emit('module_refreshed', { module: 'Budgets' });

      showToast('Transaction saved successfully', 'success');
      router.back();
    } catch (error) {
      logger.error(error);
      showToast('Failed to save transaction', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const smartSuggestions = useMemo(() => {
    if (!selectedPayee?.id || recentTransactions.length === 0) {
      return {
        categoryIds: [] as string[],
        defaultGroupId: null,
        amounts: [] as number[],
        descriptions: [] as string[],
      };
    }
    return getSmartSuggestions(recentTransactions, selectedPayee.id, type);
  }, [recentTransactions, selectedPayee, type]);

  const suggestedCategories = useMemo(() => {
    if (smartSuggestions.categoryIds.length < 2) return [];
    return smartSuggestions.categoryIds
      .map((id) => categories.find((c) => c.id === id))
      .filter((c): c is Category => Boolean(c));
  }, [smartSuggestions.categoryIds, categories]);

  const duplicateMatch = useMemo(() => {
    const parsedAmount = parseFloat(amount);
    if (!selectedPayee?.id || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return null;
    return findRecentDuplicate(recentTransactions, {
      id: editTx?.id,
      payee_id: selectedPayee.id,
      amount: parsedAmount,
      type,
      timestampMs: date.getTime(),
    });
  }, [recentTransactions, selectedPayee, amount, type, date, editTx]);

  const currentIconColor = type === 'Income' ? colors.success : colors.danger;
  const currentIconBg = type === 'Income' ? colors.success + '20' : colors.danger + '20';

  return (
    <View style={styles.container}>
      <BottomSheet
        visible={true}
        onClose={() => router.back()}
        title={editTx ? 'Edit Transaction' : 'Add Transaction'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {!editTx && (
                <SegmentedControl
                  options={[
                    { label: 'Expense', value: 'Expense', activeColor: colors.danger },
                    { label: 'Income', value: 'Income', activeColor: colors.success },
                  ]}
                  selectedValue={type}
                  onValueChange={(val: 'Expense' | 'Income') => setType(val)}
                  variant="medium"
                  containerStyle={common.mb12}
                />
              )}

              {/* Date / Time Selector */}
              <NativeDatePicker date={date} onDateChange={setDate} containerStyle={common.mb12} />

              <TransactionSelectorRow
                selectedPayee={selectedPayee}
                selectedCategory={selectedCategory}
                selectedGroup={selectedGroup}
                onPressPayee={() => setShowModal('Payee')}
                onPressCategory={() => setShowModal('Category')}
                onPressGroup={() => setShowModal('Group')}
                colors={colors}
                currentIconBg={currentIconBg}
                currentIconColor={currentIconColor}
              />

              {suggestedCategories.length >= 2 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  <Text style={[styles.chipLabel, { color: colors.textSecondary }]}>
                    Categories:
                  </Text>
                  {suggestedCategories.map((cat) => {
                    const active = selectedCategory?.id === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary + '20' : colors.card,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                        onPress={() => setSelectedCategory(cat)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? colors.primary : colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <TransactionFormFields
                amount={amount}
                setAmount={setAmount}
                description={description}
                setDescription={setDescription}
                productLink={productLink}
                setProductLink={setProductLink}
                iconColor={currentIconColor}
                colors={colors}
                autoFocus={!editTx}
              />

              {smartSuggestions.amounts.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  <Text style={[styles.chipLabel, { color: colors.textSecondary }]}>Amounts:</Text>
                  {smartSuggestions.amounts.map((amt) => (
                    <TouchableOpacity
                      key={amt}
                      style={[
                        styles.chip,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                      onPress={() => setAmount(String(amt))}
                    >
                      <Text style={[styles.chipText, { color: colors.text }]}>
                        {formatCurrency(amt)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {smartSuggestions.descriptions.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  <Text style={[styles.chipLabel, { color: colors.textSecondary }]}>Notes:</Text>
                  {smartSuggestions.descriptions.map((desc) => (
                    <TouchableOpacity
                      key={desc}
                      style={[
                        styles.chip,
                        styles.descChip,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                      onPress={() => setDescription(desc)}
                    >
                      <Text style={[styles.chipText, { color: colors.text }]} numberOfLines={1}>
                        {desc}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {duplicateMatch && (
                <View
                  style={[
                    styles.dupBanner,
                    { backgroundColor: colors.danger + '18', borderColor: colors.danger + '40' },
                  ]}
                >
                  <Icon name="warning" size={16} color={colors.danger} />
                  <Text style={[styles.dupText, { color: colors.danger }]}>
                    Possible duplicate: {formatCurrency(duplicateMatch.amount)} logged within 5 min.
                  </Text>
                </View>
              )}

              {!editTx && (
                <View style={[styles.locationRow, common.mt12]}>
                  <View style={common.flex1}>
                    <Text style={[styles.locationLabel, { color: colors.textSecondary }]}>
                      Include Location {locationSource && `(${locationSource})`}
                    </Text>
                    {location && includeLocation && (
                      <TouchableOpacity onPress={handleOpenMaps} activeOpacity={0.6}>
                        <Text style={[styles.coordsText, { color: colors.primary }]}>
                          {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.locationToggle,
                      {
                        backgroundColor: includeLocation ? currentIconColor : colors.background,
                        borderColor: includeLocation ? currentIconColor : colors.border,
                      },
                    ]}
                    onPress={handleLocationToggle}
                    disabled={fetchingLocation}
                  >
                    {fetchingLocation ? (
                      <NativeLoadingIndicator size="small" color={colors.text} />
                    ) : (
                      <Icon
                        name={includeLocation ? 'location-on' : 'location-off'}
                        size={18}
                        color={includeLocation ? 'white' : colors.textSecondary}
                      />
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {editTx && (
                <TransactionLocationEditRow
                  location={location}
                  onEditPress={() => setShowLocationSheet(true)}
                  colors={colors}
                />
              )}
            </ScrollView>

            {/* Save Button */}
            <TouchableOpacity
              style={[
                styles.saveBtn,
                { backgroundColor: currentIconColor },
                submitting && styles.submitting,
              ]}
              onPress={handleSave}
              disabled={submitting}
            >
              {submitting ? (
                <NativeLoadingIndicator color="white" />
              ) : (
                <Text style={styles.saveBtnText}>Save Transaction</Text>
              )}
            </TouchableOpacity>

            <ItemSelectorModal
              visible={showModal === 'Category'}
              onClose={() => setShowModal(null)}
              type="Category"
              data={categories.filter((c) => c.type === type)}
              searchQuery={modalSearch}
              onSearchChange={setModalSearch}
              selectedItemId={selectedCategory?.id}
              onSelect={(item) => {
                setSelectedCategory(item as Category);
                setShowModal(null);
              }}
              transactionType={type}
            />
            <ItemSelectorModal
              visible={showModal === 'Payee'}
              onClose={() => setShowModal(null)}
              type="Payee"
              data={[{ id: 'none', name: 'None' }, ...payees] as (Category | Payee)[]}
              searchQuery={modalSearch}
              onSearchChange={setModalSearch}
              selectedItemId={selectedPayee?.id}
              onSelect={(item) => {
                const nextPayee = item.id === 'none' ? null : (item as Payee);
                setSelectedPayee(nextPayee);
                if (!editTx && !quickTx && nextPayee?.id) {
                  const s = getSmartSuggestions(recentTransactions, nextPayee.id, type);
                  if (s.categoryIds[0]) {
                    const cat = categories.find((c) => c.id === s.categoryIds[0]);
                    if (cat) setSelectedCategory(cat);
                  }
                  if (s.defaultGroupId) {
                    const grp = groups.find((g) => g.id === s.defaultGroupId);
                    if (grp) setSelectedGroup(grp);
                  }
                }
                setShowModal(null);
              }}
              transactionType={type}
            />
            <ItemSelectorModal
              visible={showModal === 'Group'}
              onClose={() => setShowModal(null)}
              type="Group"
              data={
                [{ id: 'none', name: 'None' }, ...groups] as (Category | Payee | TransactionGroup)[]
              }
              searchQuery={modalSearch}
              onSearchChange={setModalSearch}
              selectedItemId={selectedGroup?.id}
              onSelect={(item) => {
                setSelectedGroup(item.id === 'none' ? null : (item as TransactionGroup));
                setShowModal(null);
              }}
              transactionType={type}
            />

            <LocationEditSheet
              visible={showLocationSheet}
              onClose={() => setShowLocationSheet(false)}
              location={location}
              onUpdateFromGPS={fetchLocation}
              onManualUpdate={handleManualLocationUpdate}
              onRemove={handleRemoveLocation}
              colors={colors}
              isFetching={fetchingLocation}
            />
          </View>
        </TouchableWithoutFeedback>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 20 },
  submitting: { opacity: 0.7 },
  saveBtn: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  saveBtnText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  locationLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  locationToggle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  coordsText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  chipLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginRight: 2,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  descChip: {
    maxWidth: 160,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 6,
  },
  dupText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
