import { Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import Dashboard from './pages/Dashboard'
import ClientList from './pages/clients/ClientList'
import ClientProfile from './pages/clients/ClientProfile'
import OnboardingWorkflow from './pages/clients/OnboardingWorkflow'
import ApprovalQueue from './pages/approvals/ApprovalQueue'
import StrategyScreen from './pages/strategies/StrategyScreen'
import CustodianAccountScreen from './pages/accounts/CustodianAccountScreen'
import PortfolioSetup from './pages/portfolios/PortfolioSetup'
import FixedIncomeDesk from './pages/fi/FixedIncomeDesk'
import FixedIncomeInstruments from './pages/fi/FixedIncomeInstruments'
import MasterData from './pages/masterdata/MasterData'
import Reporting from './pages/reporting/Reporting'
import ActivityAudit from './pages/audit/ActivityAudit'
import UserManagement from './pages/users/UserManagement'
import DealEntry from './pages/equity/DealEntry'
import AllocationScreen from './pages/equity/AllocationScreen'
import PreTradeCompliance from './pages/equity/PreTradeCompliance'
import EquityOperations from './pages/equity/EquityOperations'
import BrokerBlock from './pages/equity/BrokerBlock'
import EquityBackOffice from './pages/equity/EquityBackOffice'
import CashTransfer from './pages/cash/CashTransfer'

export default function App() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<Dashboard />} />

        {/* M4 — Client onboarding & management, in the §7.2 sequence order */}
        <Route path="/clients" element={<ClientList />} />
        <Route path="/clients/:id" element={<ClientProfile />} />
        <Route path="/onboarding/:id" element={<OnboardingWorkflow />} />
        <Route path="/accounts" element={<CustodianAccountScreen />} />
        <Route path="/strategies" element={<StrategyScreen />} />
        <Route path="/portfolios" element={<PortfolioSetup />} />

        {/* M3 — approval engine */}
        <Route path="/approvals" element={<ApprovalQueue />} />

        {/* M6 — equity front office */}
        <Route path="/equity/allocation" element={<AllocationScreen />} />
        <Route path="/equity/compliance" element={<PreTradeCompliance />} />
        <Route path="/equity/deals" element={<DealEntry />} />
        <Route path="/equity/block" element={<BrokerBlock />} />
        <Route path="/equity/operations" element={<EquityOperations />} />

        {/* M7 / M14 — equity back office, rolling & valuation */}
        <Route path="/equity/backoffice" element={<EquityBackOffice />} />

        {/* M8–M13 — fixed income */}
        <Route path="/fi/desk" element={<FixedIncomeDesk />} />
        <Route path="/fi/instruments" element={<FixedIncomeInstruments />} />

        {/* Cash & settlement */}
        <Route path="/cash" element={<CashTransfer />} />

        {/* M1 / M2 / M15 — foundations and output */}
        <Route path="/master-data" element={<MasterData />} />
        <Route path="/users" element={<UserManagement />} />
        <Route path="/reporting" element={<Reporting />} />
        <Route path="/audit" element={<ActivityAudit />} />

        <Route path="*" element={<Dashboard />} />
      </Routes>
    </AppLayout>
  )
}
