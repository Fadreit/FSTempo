import React from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { AppProvider, useApp } from './store/AppContext'
import { DesktopTitleBar, Sidebar } from './components/Sidebar'
import {
  FloatingFocusCapsule,
  FocusSettlementModal,
  SettingsModal,
  ToastStack,
  YesterdayTriageModal,
  ZenFocusOverlay,
} from './components/Overlays'
import { WelcomeOnboarding } from './components/WelcomeOnboarding'
import { TodayView } from './views/TodayView'
import { CalendarView } from './views/CalendarView'
import { TasksView } from './views/TasksView'
import { FocusView } from './views/FocusView'
import { InsightsView } from './views/InsightsView'
import { viewStageVariants } from './utils/motion'

const WorkspaceShell: React.FC = () => {
  const { activeNav, preferences } = useApp()

  return (
    <MotionConfig reducedMotion={preferences.smoothMotion === false ? 'always' : 'user'}>
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bg-chrome)] text-[var(--text-primary)]">
        <DesktopTitleBar />
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <Sidebar />
          <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-[var(--bg-canvas)] relative">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeNav}
                variants={viewStageVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="h-full w-full"
              >
                {activeNav === 'today' && <TodayView />}
                {activeNav === 'calendar' && <CalendarView />}
                {activeNav === 'tasks' && <TasksView />}
                {activeNav === 'focus' && <FocusView />}
                {activeNav === 'insights' && <InsightsView />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Global Desktop Overlays */}
        <WelcomeOnboarding />
        <FloatingFocusCapsule />
        <ZenFocusOverlay />
        <FocusSettlementModal />
        <YesterdayTriageModal />
        <SettingsModal />
        <ToastStack />
      </div>
    </MotionConfig>
  )
}

export const App: React.FC = () => {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  )
}

export default App
