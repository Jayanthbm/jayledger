import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BottomSheet } from '../BottomSheet';
import { ThemeColors } from '../../models/types';

interface AmountCalculatorModalProps {
  visible: boolean;
  initialValue: string;
  colors: ThemeColors;
  onClose: () => void;
  onApply: (value: string) => void;
}

const OPERATORS = new Set(['+', '-', '×', '÷']);

const evaluateExpression = (raw: string): number | null => {
  const expr = raw.trim();
  if (!expr) return null;

  // Tokenize numbers and binary operators safely (no eval).
  const normalized = expr.replace(/×/g, '*').replace(/÷/g, '/');
  const tokens: (number | string)[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === ' ') {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      while (
        i < normalized.length &&
        ((normalized[i] >= '0' && normalized[i] <= '9') || normalized[i] === '.')
      ) {
        numStr += normalized[i];
        i++;
      }
      const n = parseFloat(numStr);
      if (Number.isNaN(n)) return null;
      tokens.push(n);
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push(ch);
      i++;
      continue;
    }
    return null;
  }

  // Drop trailing operator for live preview while typing.
  while (tokens.length > 0 && typeof tokens[tokens.length - 1] === 'string') {
    tokens.pop();
  }
  if (tokens.length === 0) return null;
  if (typeof tokens[0] === 'string') {
    if (tokens[0] === '-' && typeof tokens[1] === 'number') {
      tokens.splice(0, 2, -tokens[1]);
    } else {
      return null;
    }
  }

  // First pass: * and /
  const pass1: (number | string)[] = [tokens[0]];
  for (let j = 1; j < tokens.length; j += 2) {
    const op = tokens[j];
    const rhs = tokens[j + 1];
    if (typeof op !== 'string' || typeof rhs !== 'number') return null;
    if (op === '*' || op === '/') {
      const lhs = pass1.pop() as number;
      if (op === '/' && rhs === 0) return null;
      pass1.push(op === '*' ? lhs * rhs : lhs / rhs);
    } else {
      pass1.push(op, rhs);
    }
  }

  // Second pass: + and -
  let result = pass1[0] as number;
  for (let j = 1; j < pass1.length; j += 2) {
    const op = pass1[j];
    const rhs = pass1[j + 1] as number;
    result = op === '+' ? result + rhs : result - rhs;
  }

  return Number.isFinite(result) ? result : null;
};

const formatResult = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};

const BUTTON_ROWS = [
  ['C', '÷', '×', '⌫'],
  ['7', '8', '9', '-'],
  ['4', '5', '6', '+'],
  ['1', '2', '3', '='],
  ['00', '0', '.', 'USE'],
];

export const AmountCalculatorModal: React.FC<AmountCalculatorModalProps> = ({
  visible,
  initialValue,
  colors,
  onClose,
  onApply,
}) => {
  const [expression, setExpression] = useState('');

  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        const cleaned = initialValue.replace(/[^0-9.]/g, '');
        setExpression(cleaned);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [visible, initialValue]);

  const evaluated = useMemo(() => evaluateExpression(expression), [expression]);

  const handleKey = (key: string) => {
    if (key === 'C') {
      setExpression('');
      return;
    }
    if (key === '⌫') {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      if (evaluated !== null) {
        setExpression(formatResult(evaluated));
      }
      return;
    }
    if (key === 'USE') {
      if (evaluated !== null && evaluated >= 0) {
        onApply(formatResult(evaluated));
        onClose();
      }
      return;
    }
    if (OPERATORS.has(key)) {
      setExpression((prev) => {
        if (!prev) return '';
        const last = prev[prev.length - 1];
        if (OPERATORS.has(last)) {
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      });
      return;
    }
    if (key === '.') {
      setExpression((prev) => {
        const parts = prev.split(/[+\-×÷]/);
        const currentPart = parts[parts.length - 1] || '';
        if (currentPart.includes('.')) return prev;
        return currentPart.length === 0 ? `${prev}0.` : `${prev}.`;
      });
      return;
    }
    setExpression((prev) => prev + key);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Calculator">
      <View
        style={[styles.display, { backgroundColor: colors.background, borderColor: colors.border }]}
      >
        <Text style={[styles.expressionText, { color: colors.text }]} numberOfLines={1}>
          {expression || '0'}
        </Text>
        <Text style={[styles.previewText, { color: colors.textSecondary }]} numberOfLines={1}>
          {evaluated !== null ? `= ₹${formatResult(evaluated)}` : ' '}
        </Text>
      </View>

      <View style={styles.grid}>
        {BUTTON_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.row}>
            {row.map((key) => {
              const isOp = OPERATORS.has(key);
              const isUse = key === 'USE';
              const isEq = key === '=';
              const isClear = key === 'C' || key === '⌫';

              const bgColor = isUse
                ? colors.primary
                : isEq
                  ? colors.primary + '22'
                  : isOp
                    ? colors.primary + '14'
                    : isClear
                      ? colors.border + '80'
                      : colors.background;

              const txtColor = isUse ? '#fff' : isOp || isEq ? colors.primary : colors.text;

              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.keyBtn, { backgroundColor: bgColor, borderColor: colors.border }]}
                  onPress={() => handleKey(key)}
                  activeOpacity={0.7}
                  disabled={isUse && (evaluated === null || evaluated < 0)}
                >
                  {key === '⌫' ? (
                    <MaterialIcons name="backspace" size={20} color={txtColor} />
                  ) : (
                    <Text style={[styles.keyText, { color: txtColor }]}>{isUse ? 'Use' : key}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  display: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
    alignItems: 'flex-end',
  },
  expressionText: {
    fontSize: 28,
    fontWeight: '700',
  },
  previewText: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4,
  },
  grid: {
    gap: 8,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  keyBtn: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 18,
    fontWeight: '700',
  },
});
