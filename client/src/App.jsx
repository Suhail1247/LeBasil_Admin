import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import ModulePage from './pages/ModulePage'
import Accounts from './pages/Accounts'
import Settings from './pages/Settings'
import InventoryDetail from './pages/InventoryDetail'
import MaterialDetails from './pages/MaterialDetails'
import FormulaDetailsPage from './pages/FormulaDetailsPage'
import FormulaVersionDetailsPage from './pages/FormulaVersionDetailsPage'
import AccordDetailsPage from './pages/AccordDetailsPage'
import LowStock from './pages/LowStock'

function Protected() {
    const { user } = useAuth()
    return user ? <Layout /> : <Navigate to="/login" replace />
}

const modules = [
    ['materials', 'Materials'],
    ['accords', 'Accords'],
    ['packaging', 'Packaging'],
    ['inventory', 'Inventory'],
    ['formulas', 'Formulas'],
    ['production', 'Production'],
    ['evaluation', 'Evaluation'],
    ['finance', 'Finance'],
    ['documents', 'Documents'],
    ['suppliers', 'Suppliers'],
    ['products', 'Products'],
    ['knowledge-base', 'Knowledge Base'],
    ['experiments', 'Experiments'],
    ['reports', 'Reports'],
]

export default function App() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route element={<Protected />}>
                <Route
                    path="/inventory/:id"
                    element={<InventoryDetail />}
                />

                <Route
                    path="/materials/:id"
                    element={<MaterialDetails />}
                />

                <Route
                    path="/formulas/:id/versions/:versionId"
                    element={<FormulaVersionDetailsPage />}
                />

                <Route
                    path="/formulas/:id"
                    element={<FormulaDetailsPage />}
                />

                <Route
                    path="/accords/:id"
                    element={<AccordDetailsPage />}
                />

                <Route
                    path="/low-stock"
                    element={<LowStock />}
                />

                <Route path="/dashboard" element={<Dashboard />} />

                {modules.map(([slug, title]) => (
                    <Route
                        key={slug}
                        path={'/' + slug}
                        element={<ModulePage slug={slug} title={title} />}
                    />
                ))}

                <Route path="/accounts" element={<Accounts />} />
                <Route path="/settings" element={<Settings />} />
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
    )
}