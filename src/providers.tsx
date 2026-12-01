import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { store } from '@/store/store';
import { HashRouter, useNavigate, useLocation } from 'react-router-dom';
import { ProgramsProvider } from '@/context/ProgramsContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { DateProvider } from '@/context/DateContext';
import { ExerciseLogCalendarProvider } from '@/context/ExerciseLogCalendarContext';
import { Toaster } from 'react-hot-toast';
import { StatePersistence } from '@/utils/statePersistence';
import { useAndroidBackButton } from '@/hooks/useBackButton';

interface ProvidersProps {
  children: React.ReactNode;
}

// Component to handle navigation restoration and back button
const NavigationHandler: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Restore saved navigation state on mount
  useEffect(() => {
    const savedState = StatePersistence.restoreState();
    if (savedState && savedState.currentPath) {
      const targetPath = savedState.currentPath.replace('#', '');
      if (targetPath !== location.pathname && targetPath !== '#/') {
        navigate(targetPath, { replace: true });
      }

      if (savedState.scrollPosition) {
        StatePersistence.restoreScrollPosition(savedState.scrollPosition);
      }
    }
  }, []); // Only run once on mount

  // Handle Android/mobile back button
  useAndroidBackButton();

  // Save state on location change
  useEffect(() => {
    StatePersistence.saveState();
  }, [location]);

  return null;
};

export const Providers: React.FC<ProvidersProps> = ({ children }) => {
  return (
    <Provider store={store}>
      <HashRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true
        }}
      >
        <NavigationHandler />
        <SettingsProvider>
          <DateProvider>
            <ExerciseLogCalendarProvider>
              <ProgramsProvider>
                {children}
                <Toaster 
                  position="top-center"
                  toastOptions={{
                    duration: 2000,
                    style: {
                      background: 'var(--color-bg-tertiary)',
                      color: 'var(--color-text-primary)',
                      border: '1px solid var(--color-border)',
                    },
                  }}
                />
              </ProgramsProvider>
            </ExerciseLogCalendarProvider>
          </DateProvider>
        </SettingsProvider>
      </HashRouter>
    </Provider>
  );
};
