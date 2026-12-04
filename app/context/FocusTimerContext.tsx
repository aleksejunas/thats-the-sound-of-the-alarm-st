import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AlarmModule from '../../modules/alarm-module';

type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

type FocusTimerContextType = {
  time: number; // seconds left
  status: TimerStatus;
  focusDuration: number; // in minutes
  breakDuration: number; // in minutes
  isBreak: boolean;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  skipToBreak: () => void;
  setFocusDuration: (minutes: number) => void;
  setBreakDuration: (minutes: number) => void;
};

// Shown on the alarm screen. The label also tells which phase was running
// when the app restarts.
const FOCUS_LABEL = 'Focus session done';
const BREAK_LABEL = 'Break is over';
const DURATIONS_KEY = '@focus-durations';

const FocusTimerContext = createContext<FocusTimerContextType | null>(null);

/**
 * The native module owns the countdown, so it rings even when the app is
 * closed. This context only shows the time left until the stored end time.
 */
export const FocusTimerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [focusDuration, setFocusDurationState] = useState(25);
  const [breakDuration, setBreakDurationState] = useState(5);
  const [isBreak, setIsBreak] = useState(false);
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [endAt, setEndAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(25 * 60); // when not running
  const [now, setNow] = useState(Date.now());

  const phaseSeconds = useCallback(
    (breakPhase: boolean) => (breakPhase ? breakDuration : focusDuration) * 60,
    [breakDuration, focusDuration],
  );

  // The time is up: get the next phase ready, like a Pomodoro timer does
  const finish = useCallback(() => {
    const nextIsBreak = !isBreak;
    setEndAt(null);
    setIsBreak(nextIsBreak);
    setRemaining(phaseSeconds(nextIsBreak));
    setStatus('completed');
  }, [isBreak, phaseSeconds]);

  // On start: load saved lengths, and pick up a timer that runs in native
  useEffect(() => {
    AsyncStorage.getItem(DURATIONS_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (typeof saved.focus === 'number') setFocusDurationState(saved.focus);
        if (typeof saved.break === 'number') setBreakDurationState(saved.break);
        if (typeof saved.focus === 'number') setRemaining(saved.focus * 60);
      })
      .catch(() => {}); // defaults are fine
    const running = AlarmModule.getFocusTimer();
    if (running && running.endAt > Date.now()) {
      setIsBreak(running.label === BREAK_LABEL);
      setEndAt(running.endAt);
      setStatus('running');
    }
  }, []);

  // Redraw while running. The time left is always counted from endAt
  useEffect(() => {
    if (status !== 'running' || endAt === null) return;
    const interval = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endAt) finish();
    }, 250);
    return () => clearInterval(interval);
  }, [status, endAt, finish]);

  // Native rang (or the app was closed meanwhile): see if the timer is done
  useEffect(() => {
    const check = () => {
      if (status === 'running' && AlarmModule.getFocusTimer() === null) {
        finish();
      }
    };
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    const fired = AlarmModule.addListener('onAlarmFired', check);
    return () => {
      appState.remove();
      fired.remove();
    };
  }, [status, finish]);

  const saveDurations = (focus: number, breakMinutes: number) => {
    AsyncStorage.setItem(
      DURATIONS_KEY,
      JSON.stringify({ focus, break: breakMinutes }),
    ).catch(() => {});
  };

  const startTimer = () => {
    const seconds = remaining > 0 ? remaining : phaseSeconds(isBreak);
    setNow(Date.now());
    setEndAt(
      AlarmModule.startFocusTimer(seconds, isBreak ? BREAK_LABEL : FOCUS_LABEL),
    );
    setStatus('running');
  };

  const pauseTimer = () => {
    if (endAt !== null) {
      setRemaining(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    }
    AlarmModule.cancelFocusTimer();
    setEndAt(null);
    setStatus('paused');
  };

  const resetTimer = () => {
    AlarmModule.cancelFocusTimer();
    setEndAt(null);
    setRemaining(phaseSeconds(isBreak));
    setStatus('idle');
  };

  const skipToBreak = () => {
    AlarmModule.cancelFocusTimer();
    setEndAt(null);
    setIsBreak(!isBreak);
    setRemaining(phaseSeconds(!isBreak));
    setStatus('idle');
  };

  const setFocusDuration = (minutes: number) => {
    setFocusDurationState(minutes);
    saveDurations(minutes, breakDuration);
    if (!isBreak && status === 'idle') setRemaining(minutes * 60);
  };

  const setBreakDuration = (minutes: number) => {
    setBreakDurationState(minutes);
    saveDurations(focusDuration, minutes);
    if (isBreak && status === 'idle') setRemaining(minutes * 60);
  };

  const time =
    status === 'running' && endAt !== null
      ? Math.max(0, Math.ceil((endAt - now) / 1000))
      : remaining;

  return (
    <FocusTimerContext.Provider
      value={{
        time,
        status,
        focusDuration,
        breakDuration,
        isBreak,
        startTimer,
        pauseTimer,
        resetTimer,
        skipToBreak,
        setFocusDuration,
        setBreakDuration,
      }}
    >
      {children}
    </FocusTimerContext.Provider>
  );
};

export const useFocusTimer = () => {
  const context = useContext(FocusTimerContext);
  if (!context) {
    throw new Error('useFocusTimer must be used within a FocusTimerProvider');
  }
  return context;
};

export default FocusTimerContext;
