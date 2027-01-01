import React, { useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Linking,
  DeviceEventEmitter,
} from 'react-native';
import { Image } from 'expo-image';
import { Transaction, MaterialIconName } from '../models/types';
import { useTheme } from '../store/ThemeContext';
import Icon from '@expo/vector-icons/MaterialIcons';
import { formatCurrency, formatDate } from '../utils/formatters';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { FinancialListItem } from './common/FinancialListItem';
import { logger } from '../utils/logger';
import { syncTransactions } from '../services/syncService';
import { useAuth } from '../store/AuthContext';

interface TransactionCardProps {
  transaction: Transaction;
  onEdit?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  onFilterPayee?: (payeeId: string | null) => void;
  onFilterCategory?: (categoryId: string | null) => void;
  /** Long-press on the row — used for "duplicate this transaction". */
  onLongPress?: (tx: Transaction) => void;
  /** Swipe-right action — duplicate this transaction as a new entry. */
  onDuplicate?: (tx: Transaction) => void;
  /** Swipe-action delete that skips the confirmation dialog and offers Undo. */
  onQuickDelete?: (tx: Transaction) => void;
  compact?: boolean;
}

export const TransactionCard = React.memo(
  ({
    transaction,
    onEdit,
    onDelete,
    onFilterPayee,
    onFilterCategory,
    onLongPress,
    onDuplicate,
    onQuickDelete,
    compact = false,
  }: TransactionCardProps) => {
    const { colors } = useTheme();
    const { session } = useAuth();
    const swipeableRef = useRef<React.ElementRef<typeof Swipeable>>(null);
    const isIncome = transaction.type === 'Income';

    const handleEdit = () => {
      swipeableRef.current?.close();
      onEdit?.(transaction);
    };

    /** Swipe action: delete immediately with an Undo toast instead of a dialog. */
    const handleSwipeDelete = () => {
      swipeableRef.current?.close();
      if (onQuickDelete) onQuickDelete(transaction);
      else onDelete?.(transaction);
    };

    const handleOpenLink = () => {
      if (transaction.product_link) {
        Linking.openURL(transaction.product_link).catch((err) =>
          logger.error('Failed to open URL:', err),
        );
      }
    };

    const handleOpenMap = () => {
      if (transaction.latitude && transaction.longitude) {
        const url = `https://www.google.com/maps/search/?api=1&query=${transaction.latitude},${transaction.longitude}`;
        Linking.openURL(url).catch((err) => logger.error('Failed to open Map:', err));
      }
    };

    const handleSync = async () => {
      if (!session?.user?.id || transaction.sync_status !== 1) return;
      try {
        await syncTransactions(session.user.id, true);
        DeviceEventEmitter.emit('module_refreshed', { module: 'Transactions' });
        DeviceEventEmitter.emit('module_refreshed', { module: 'Dashboard' });
      } catch (err) {
        logger.error('Failed to manually sync transaction:', err);
      }
    };

    const handleDuplicate = () => {
      swipeableRef.current?.close();
      onDuplicate?.(transaction);
    };

    const renderLeftActions = () => (
      <View style={styles.leftActionsContainer}>
        <TouchableOpacity
          style={[
            styles.actionButton,
            styles.leftActionButton,
            { backgroundColor: colors.success },
          ]}
          onPress={handleDuplicate}
        >
          <Icon name="content-copy" size={22} color="white" />
        </TouchableOpacity>
      </View>
    );

    const renderRightActions = () => (
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.primary }]}
          onPress={handleEdit}
        >
          <Icon name="edit" size={24} color="white" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.danger }]}
          onPress={handleSwipeDelete}
        >
          <Icon name="delete" size={24} color="white" />
        </TouchableOpacity>
      </View>
    );

    const payeeNode = transaction.payee_name ? (
      <TouchableOpacity
        style={styles.payeeRow}
        onPress={() => onFilterPayee?.(transaction.payee_id)}
        activeOpacity={0.6}
      >
        {transaction.payee_logo ? (
          <Image
            source={{ uri: transaction.payee_logo }}
            style={styles.payeeLogo}
            contentFit="contain"
            transition={200}
            cachePolicy="disk"
          />
        ) : (
          <View style={[styles.payeeLogoPlaceholder, { backgroundColor: colors.border }]}>
            <Icon name="person" size={10} color={colors.textSecondary} />
          </View>
        )}
        <Text style={[styles.payeeName, { color: colors.textSecondary }]} numberOfLines={1}>
          {transaction.payee_name}
        </Text>
      </TouchableOpacity>
    ) : null;

    const groupNode = transaction.group_name ? (
      <View
        style={[
          styles.groupTag,
          {
            backgroundColor: colors.primary + '12',
            borderColor: colors.primary + '30',
          },
        ]}
      >
        <Icon name="folder" size={10} color={colors.primary} style={styles.groupIcon} />
        <Text style={[styles.groupName, { color: colors.primary }]} numberOfLines={1}>
          {transaction.group_name}
        </Text>
      </View>
    ) : null;

    const linkNode = transaction.product_link ? (
      <TouchableOpacity
        style={[styles.iconPill, { backgroundColor: colors.primary + '15' }]}
        onPress={handleOpenLink}
        activeOpacity={0.6}
      >
        <Icon name="link" size={14} color={colors.primary} />
      </TouchableOpacity>
    ) : null;

    const mapNode =
      transaction.latitude && transaction.longitude ? (
        <TouchableOpacity
          style={[styles.iconPill, { backgroundColor: colors.success + '15' }]}
          onPress={handleOpenMap}
          activeOpacity={0.6}
        >
          <Icon name="map" size={14} color={colors.success} />
        </TouchableOpacity>
      ) : null;

    const isSynced = transaction.sync_status !== 1;
    const syncTag = !isSynced ? (
      <TouchableOpacity
        style={[styles.syncTag, { backgroundColor: colors.textSecondary + '25' }]}
        onPress={handleSync}
        activeOpacity={0.6}
      >
        <Icon name="cloud-upload" size={12} color={colors.textSecondary} />
      </TouchableOpacity>
    ) : null;

    const firstRowHasContent = payeeNode || linkNode || mapNode;

    const footerNode = (
      <View style={styles.footerColumn}>
        {firstRowHasContent && (
          <View style={styles.footerRow}>
            {payeeNode}
            {payeeNode && (linkNode || mapNode) && (
              <View style={[styles.footerSeparator, { backgroundColor: colors.border }]} />
            )}
            <View style={styles.iconContainer}>
              {linkNode}
              {mapNode}
            </View>
          </View>
        )}
        {groupNode && (
          <View style={[styles.groupRowContainer, firstRowHasContent && styles.groupRowMargin]}>
            {groupNode}
          </View>
        )}
      </View>
    );

    const cardContent = (
      <View style={[styles.cardWrapper, !compact && styles.containerNormal]}>
        <FinancialListItem
          title={transaction.category_name || 'No Category'}
          subtitle={transaction.description || undefined}
          icon={(transaction.category_app_icon || 'receipt') as MaterialIconName}
          iconColor={isIncome ? colors.success : colors.primary}
          amountText={`${isIncome ? '+' : '-'} ${formatCurrency(transaction.amount)}`}
          amountColor={isIncome ? colors.success : colors.danger}
          metaText={formatDate(transaction.transaction_timestamp, compact ? 'dd MMM, p' : 'PPp')}
          rightBottomNode={footerNode}
          onIconPress={() => onFilterCategory?.(transaction.category_id)}
          compact={compact}
          containerStyle={compact ? styles.containerCompact : styles.fullWidthContainer}
        />
        {syncTag}
      </View>
    );

    // Long-press wrapper: duplicates the row without stealing the tap handlers
    // or the swipe gesture that belongs to the FinancialListItem internals.
    const longPressContent = onLongPress ? (
      <TouchableOpacity
        activeOpacity={1}
        delayLongPress={350}
        onLongPress={() => {
          swipeableRef.current?.close();
          onLongPress(transaction);
        }}
      >
        {cardContent}
      </TouchableOpacity>
    ) : (
      cardContent
    );

    if (onEdit || onDelete || onDuplicate) {
      return (
        <Swipeable
          ref={swipeableRef}
          renderLeftActions={onDuplicate ? renderLeftActions : undefined}
          renderRightActions={onEdit || onDelete ? renderRightActions : undefined}
          friction={2}
          leftThreshold={40}
          rightThreshold={40}
        >
          {longPressContent}
        </Swipeable>
      );
    }

    return longPressContent;
  },
);

TransactionCard.displayName = 'TransactionCard';

const styles = StyleSheet.create({
  payeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  payeeLogo: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 6,
  },
  payeeLogoPlaceholder: {
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  payeeName: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  groupTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  groupIcon: {
    marginRight: 4,
  },
  groupName: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  leftActionsContainer: {
    flexDirection: 'row',
    marginVertical: 6,
    marginLeft: 24,
  },
  leftActionButton: {
    marginLeft: 0,
    marginRight: 8,
  },
  actionsContainer: {
    flexDirection: 'row',
    marginVertical: 6,
    marginRight: 16,
  },
  actionButton: {
    width: 70,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
    marginLeft: 8,
  },
  containerCompact: {
    marginHorizontal: 0,
  },
  containerNormal: {
    marginHorizontal: 16,
  },
  footerColumn: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  groupRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  groupRowMargin: {
    marginTop: 6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  iconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardWrapper: {
    position: 'relative',
  },
  syncTag: {
    position: 'absolute',
    top: 10,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    zIndex: 10,
    elevation: 3,
  },
  fullWidthContainer: {
    marginHorizontal: 0,
  },
});
