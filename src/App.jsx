import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PunchProvider } from './context/PunchContext';
import { NotificationProvider } from './context/NotificationContext';
import { FeedbackProvider } from './components/ui/feedback';
import AppRoutes from './routes/AppRoutes';

// The punch state (Punch In / Punch Out and the timer) is shared by the header,
// the once-a-day popup and the Today tab. It sits inside the auth provider,
// because it is for whoever is signed in.
function WithPunch({ children }) {
  const { user } = useAuth();
  return <PunchProvider user={user}>{children}</PunchProvider>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WithPunch>
          <NotificationProvider>
            <FeedbackProvider>
              <AppRoutes />
            </FeedbackProvider>
          </NotificationProvider>
        </WithPunch>
      </AuthProvider>
    </BrowserRouter>
  );
}
