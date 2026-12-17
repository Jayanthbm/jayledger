import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Toast, ToastType } from '../components/Toast';
import { triggerSuccess, triggerWarning, triggerError, triggerSelection } from '../utils/haptics';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, action?: ToastAction) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [type, setType] = useState<ToastType>('info');
  const [action, setAction] = useState<ToastAction | undefined>(undefined);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const hideToast = useCallback(() => {
    setVisible(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  const showToast = useCallback((msg: string, t: ToastType = 'info', act?: ToastAction) => {
    // Trigger haptics based on type
    if (t === 'success') {
      triggerSuccess();
    } else if (t === 'error') {
      triggerError();
    } else if (t === 'warning') {
      triggerWarning();
    } else {
      triggerSelection();
    }

    // If already showing, hide first to re-trigger animation if possible,
    // or just update message. Re-triggering is better for user feedback.
    setVisible(false);

    setTimeout(() => {
      setMessage(msg);
      setType(t);
      setAction(act);
      setVisible(true);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      // Give the user a little longer to hit an action such as Undo.
      timerRef.current = setTimeout(
        () => {
          setVisible(false);
        },
        act ? 5000 : 3000,
      );
    }, 10);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      {/* Hide the action button while the toast is sliding out so a stray tap
          cannot fire it after the window has visually closed. */}
      <Toast
        visible={visible}
        message={message}
        type={type}
        action={visible ? action : undefined}
        onHide={hideToast}
      />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
