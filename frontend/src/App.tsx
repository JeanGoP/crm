import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert, AppBar, Autocomplete, Box, Button, Card, CardContent, Checkbox, Chip, CssBaseline, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, Drawer, Grid, IconButton, LinearProgress, MenuItem,
  FormControlLabel, Paper, Snackbar, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, InputAdornment,
  ThemeProvider, Toolbar, Tooltip, Typography, createTheme, alpha, useMediaQuery, useTheme
} from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import DashboardIcon from '@mui/icons-material/Dashboard';
import Groups from '@mui/icons-material/Groups';
import Handshake from '@mui/icons-material/Handshake';
import ViewKanban from '@mui/icons-material/ViewKanban';
import EventNote from '@mui/icons-material/EventNote';
import Settings from '@mui/icons-material/Settings';
import Logout from '@mui/icons-material/Logout';
import Menu from '@mui/icons-material/Menu';
import Add from '@mui/icons-material/Add';
import Check from '@mui/icons-material/Check';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Edit from '@mui/icons-material/Edit';
import Delete from '@mui/icons-material/Delete';
import SyncAlt from '@mui/icons-material/SyncAlt';
import Close from '@mui/icons-material/Close';
import Inventory2 from '@mui/icons-material/Inventory2';
import ReceiptLong from '@mui/icons-material/ReceiptLong';
import Download from '@mui/icons-material/Download';
import UploadFile from '@mui/icons-material/UploadFile';
import Assignment from '@mui/icons-material/Assignment';
import LocalShipping from '@mui/icons-material/LocalShipping';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import AddTask from '@mui/icons-material/AddTask';
import WhatsApp from '@mui/icons-material/WhatsApp';
import Assessment from '@mui/icons-material/Assessment';
import AutoAwesome from '@mui/icons-material/AutoAwesome';
import Search from '@mui/icons-material/Search';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { AxiosError } from 'axios';
import { api } from './api';
import { quotePayments, isQuoteBundle, quoteTermLimit, quoteCustomerName, currencyInputValue, updateQuoteTerms, validErpQuotePrice } from './quotePayments';
import { findDuplicateCreditPhones, duplicateCreditPhoneMessage, creditPhoneFieldError } from './creditPhones';
import { QuotesTable } from './QuotesTable';
import { QuoteFollowUpDialog, type QuoteFollowUp } from './QuoteFollowUpDialog';
import { QuoteWhatsAppStatus } from './QuoteWhatsAppStatus';
import { ErpQuotePriceField, ErpQuoteProductPicker, erpQuotePrice } from './ErpQuoteProductPicker';
import { ErpProductSync } from './ErpProductSync';
import { CustomersTable } from './CustomersTable';
import { CompactRecordsTable } from './CompactRecordsTable';
import { CreditFormDetailsFields, type CreditFormDetails } from './CreditFormDetailsFields';
import { CreditDocumentPreviewDialog } from './CreditDocumentPreviewDialog';
import { NotificationCenter } from './NotificationCenter';
import { CommercialReportsPdfPage } from './CommercialReportsPdfPage';
import { QuoteDraftPage, type DraftPageConfig } from './QuoteDraftPage';
import { RecordFormPage, RecordFormSection, useRecordForm } from './RecordFormPage';
import { PageHeader as Header } from './PageHeader';
import { formatQuoteRateFactor, parseQuoteRateFactor, quoteRateFactorError, quoteRateFactorHint } from './quoteRateFactor';
import { statusColors, uiAccent, uiBorder, uiCardShadow, uiCssVariables, uiHeroGradient, uiHeroText, uiInk, uiInputBorder, uiMuted, uiNavy, uiNavyDeep, uiNavyLight, uiPage, uiPrimary, uiPrimaryDark, uiSoft, uiSurface, uiTint, uiTintBorder } from './designTokens';
import { useAuthStore } from './store';
import { Activity, ColombianIdentityLookup, CollectionOrder, CommercialInventory, CommercialInventorySummary, CommercialReports, Company, CreditApplication, CreditCoDebtor, CreditDocument, Customer, Customer360, CustomerAiAnalysis, CustomerTimelineItem, Dashboard, Deal, DealStage, ErpIntegrationState, ExternalInventoryWarehouse, FinancialSettings, Lead, LoginAccessReport, MotorcycleDelivery, Procedure, Product, ProductCategory, ProductPhoto, Promotion, Quote, QuoteChargeConcept, QuoteSalesPoint, QuoteSimulationResult, SalesPoint, SalesPointRate, User } from './types';

const drawerWidth = 272;
const today = new Date().toISOString().slice(0, 10);
const currentMonthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
const simitUrl = 'https://www.fcm.org.co/simit/#/home-public';
const runtUrl = 'https://portalpublico.runt.gov.co/#/consulta-ciudadano-documento/consulta/consulta-ciudadano-documento';
const companyLogoWidth = 320;
const companyLogoHeight = 160;
const companyLogoMaxBytes = 1_000_000;
const deliveryPhotoMaxBytes = 1_000_000;
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: uiPrimary, dark: uiPrimaryDark, contrastText: uiSurface },
    secondary: { main: uiNavy, dark: uiNavyDeep, light: uiNavyLight, contrastText: uiSurface },
    background: { default: uiPage, paper: uiSurface },
    text: { primary: uiInk, secondary: uiMuted },
    divider: uiBorder,
    info: { main: statusColors.info.fg },
    success: { main: statusColors.success.fg },
    warning: { main: statusColors.warning.fg },
    error: { main: statusColors.error.fg }
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
    button: { textTransform: 'none', fontWeight: 750 },
    h4: { letterSpacing: 0 },
    h5: { letterSpacing: 0 },
    h6: { letterSpacing: 0 }
  },
  components: {
    MuiCssBaseline: { styleOverrides: { ':root': uiCssVariables } },
    MuiButtonBase: {
      styleOverrides: { root: { '&.Mui-focusVisible': { outline: `2px solid ${uiPrimary}`, outlineOffset: 2 } } }
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border: `1px solid ${uiBorder}`,
          borderRadius: 8,
          boxShadow: uiCardShadow,
          backgroundImage: 'none',
          overflow: 'hidden'
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 8
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          minHeight: 38,
          whiteSpace: 'normal',
          textAlign: 'center',
          lineHeight: 1.15
        },
        containedPrimary: {
          boxShadow: `0 2px 6px ${alpha(uiNavyDeep, .16)}`
        },
        outlined: {
          backgroundColor: uiSurface,
          '&:hover': { backgroundColor: uiSoft }
        }
      }
    },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { backgroundColor: uiSurface, borderRadius: 8,
          transition: 'box-shadow .16s ease',
          '&:not(.Mui-error, .Mui-disabled) .MuiOutlinedInput-notchedOutline': { borderColor: uiInputBorder },
          '&:hover:not(.Mui-error, .Mui-disabled) .MuiOutlinedInput-notchedOutline': { borderColor: uiNavyLight },
          '&.Mui-focused:not(.Mui-error)': { boxShadow: `0 0 0 3px ${alpha(uiPrimary, .13)}` },
          '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': { borderColor: uiPrimary }
        }
      }
    },
    MuiInputLabel: { styleOverrides: { root: { fontWeight: 650 } } },
    MuiFormHelperText: { styleOverrides: { root: { marginLeft: 0 } } },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${uiBorder}`,
          fontSize: 13.5
        },
        head: {
          color: uiNavy,
          backgroundColor: uiTint,
          fontSize: 12,
          fontWeight: 750
        }
      }
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 14,
          boxShadow: `0 20px 70px ${alpha(uiNavyDeep, .22)}`,
          border: `1px solid ${uiBorder}`,
          maxHeight: 'calc(100dvh - 32px)'
        },
        paperFullScreen: { maxHeight: '100dvh', borderRadius: 0, border: 0 }
      }
    },
    MuiDialogTitle: { styleOverrides: { root: { fontWeight: 800, borderBottom: `1px solid ${uiBorder}`, backgroundColor: uiSoft } } },
    MuiDialogActions: { styleOverrides: { root: { borderTop: `1px solid ${uiBorder}`, padding: '12px 18px', flexWrap: 'wrap', rowGap: 6 } } },
    MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: '3px 3px 0 0' } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 750 } } },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 700
        }
      }
    }
  }
});

type NavItem = { to: string; label: string; icon: ReactNode; locked?: boolean; managerOnly?: boolean };
type NavGroup = { key: string; label: string; icon: ReactNode; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    key: 'comercial',
    label: 'Comercial',
    icon: <Handshake />,
    items: [
      { to: '/', label: 'Dashboard', icon: <DashboardIcon /> },
      { to: '/clientes', label: 'Clientes', icon: <Groups /> },
      { to: '/prospectos', label: 'Prospectos', icon: <Handshake /> },
      { to: '/cotizaciones', label: 'Cotizaciones', icon: <ReceiptLong /> },
      { to: '/actividades', label: 'Actividades', icon: <EventNote /> }
    ]
  },
  {
    key: 'credito',
    label: 'Crédito',
    icon: <Assignment />,
    items: [
      { to: '/tablero-creditos', label: 'Tablero de créditos', icon: <ViewKanban />, managerOnly: true },
      { to: '/solicitudes-credito', label: 'Solicitudes de crédito', icon: <Assignment /> },
      { to: '/ordenes-recaudo', label: 'Órdenes de recaudo', icon: <ReceiptLong /> }
    ]
  },
  {
    key: 'operacion',
    label: 'Operación',
    icon: <LocalShipping />,
    items: [
      { to: '/inventario', label: 'Inventario', icon: <Inventory2 /> },
      { to: '/tramites', label: 'Trámites', icon: <Assignment /> },
      { to: '/entregas', label: 'Entregas', icon: <LocalShipping /> }
    ]
  },
  {
    key: 'catalogos',
    label: 'Catálogos',
    icon: <Inventory2 />,
    items: [
      { to: '/productos', label: 'Productos', icon: <Inventory2 /> }
    ]
  },
  {
    key: 'reportes',
    label: 'Reportes',
    icon: <Assessment />,
    items: [
      { to: '/reportes', label: 'Reportes comerciales', icon: <Assessment /> },
      { to: '/ingresos', label: 'Ingresos de usuarios', icon: <Assessment /> }
    ]
  },
  {
    key: 'administracion',
    label: 'Administración',
    icon: <Settings />,
    items: [
      { to: '/configuracion', label: 'Configuración', icon: <Settings /> }
    ]
  }
];

type Notice = { type: 'success' | 'error' | 'info'; text: string };
type FormMode<T> = { open: boolean; item?: T };
type ProductImportResult = { created: number; updated: number; totalErrors: number; errors: string[] };

const emptyCustomer = {
  identificationType: 1,
  identificationNumber: '',
  firstNames: '',
  lastNames: '',
  firstName: '',
  middleName: '',
  lastName: '',
  secondLastName: '',
  companyName: '',
  email: '',
  phoneCountryCode: '+57',
  phone: '',
  address: '',
  city: '',
  birthDate: '',
  occupation: '',
  status: 1,
  tags: '',
  notes: ''
};
const emptyLead = { firstNames: '', lastNames: '', firstName: '', middleName: '', lastName: '', secondLastName: '', email: '', phone: '', source: 'Web', rating: 1 };
const emptyDeal = { title: '', customerId: '', stageId: '', value: 0, closeProbability: 10, estimatedCloseDate: today, status: 1 };
const emptyActivity = { title: '', description: '', type: 1, status: 1, scheduledAt: `${today}T09:00`, reminderAt: '', customerId: '', dealId: '', assignedUserId: '' };
const emptyCompany = { name: '', subdomain: '', customDomain: '', logoDataUrl: '', applianceLogoDataUrl: '', externalInventoryDatabaseName: '', active: true };
const emptyUser = { fullName: '', login: '', email: '', password: '', companyId: '', salesPointId: '', roles: ['Vendedor'], supervisedSalesPointIds: [] as string[] };
const emptyProduct = { name: '', category: 'Moto', brand: '', model: '', line: '', version: '', reference: '', description: '', engineCc: '', year: '', color: '', price: 0, soat: 0, registrationFee: 0, taxes: 0, technicalSheet: '', priceValidFrom: today, active: true, salesPointPrices: [] as { salesPointId: string; price: number | ''; priceValidFrom: string; active: boolean }[] };
const emptyCommercialInventory = { productId: '', salesPointId: '', vin: '', chassisNumber: '', engineNumber: '', plate: '', color: '', isUsed: false, mileage: '', status: 1, notes: '' };
const emptyProductCategory = { name: '', description: '', quoteAsBundle: false, active: true };
const emptyInventoryReservation = { customerId: '', quoteId: '', creditApplicationId: '', reservationExpiresAt: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), notes: '' };
const emptyFinancialSettings = { minimumWage: 1400000, consumerAnnualRate: 29.72, lowAmountAnnualRate: 56.33, factorMonthlyRate: '4,5', maxTermMonths: 30, paymentRounding: 1000, useMontelibanoTable: true, active: true };
const emptyQuoteChargeConcept = { name: '', code: '', calculationGroup: 'Gasto', defaultValueSource: 'Manual', defaultAmount: 0, order: 1, active: true };
const emptySalesPointRate = { id: '', name: 'Tasa general', factorMonthlyRate: '4,5', maxTermMonths: 30, active: true };
const emptySalesPoint = { name: '', code: '', city: '', address: '', phone: '', mainBrand: 'Honda', brandLogoDataUrl: '', factorMonthlyRate: 4.5, maxTermMonths: 30, quoteValidityDays: 7, deliveryMode: 'ConSoat', soatDays: 14, registrationDays: 20, soatProvider: '', registrationAgent: '', commercialTerms: 'Cotizacion sujeta a disponibilidad del producto, validacion comercial y aprobacion final.', externalInventoryWarehouseCodes: '', rates: [emptySalesPointRate], active: true };
const emptyPromotion = { name: '', code: '', discountType: 'Valor', discountValue: 0, productId: '', brand: '', color: '', salesPointIds: [] as string[], validFrom: today, validUntil: today, active: true };
const emptyQuoteItem = { terms: [24] as number[], productId: '', erpProduct: undefined as Product | undefined, productPrice: 0, downPayment: 0, extraPayment: 0, initialPaymentSchedule: [] as { dueDate: string; amount: number }[], insurance: 0, administrativeFees: 0, chargeValues: {} as Record<string, number>, termMonths: 24, monthlyInterestRate: 2.2, inventoryWarehouseCode: '', inventoryWarehouseName: '', inventoryPresentation: '', inventorySerialNumber: '', inventoryEngineNumber: '', inventoryChassisNumber: '' };
const emptyQuote = { bundlePayment: { ...emptyQuoteItem }, isCash: false, identificationType: 1, identificationNumber: '', customerFirstNames: '', customerLastNames: '', customerFirstName: '', customerMiddleName: '', customerLastName: '', customerSecondLastName: '', phoneCountryCode: '+57', phoneNumber: '', sendByWhatsApp: false, requirementProfileId: '', salesPointId: '', salesPointRateId: '', productId: '', downPayment: 0, insurance: 0, administrativeFees: 0, termMonths: 24, monthlyInterestRate: 2.2, items: [emptyQuoteItem], notes: '' };
const emptyCoDebtor: CreditCoDebtor = { name: '', identification: '', mobile: '', relationship: '', monthlyIncome: 0, reference1Name: '', reference1Mobile: '', reference1Relationship: '', reference2Name: '', reference2Mobile: '', reference2Relationship: '', active: true };
const emptyCreditApplication = {
  formDetails: {} as CreditFormDetails,
  firstDueDate: '', coDebtors: [] as CreditCoDebtor[],
  customerId: '', productId: '', quoteId: '', dealId: '', identificationType: 1, identificationNumber: '', birthDate: '', mobile: '', address: '', city: '', occupation: '',
  monthlyIncome: 0, downPayment: 0, termMonths: 24, motorcycleValue: 0,
  coDebtorName: '', coDebtorIdentification: '', coDebtorMobile: '', coDebtorRelationship: '', coDebtorMonthlyIncome: 0,
  reference1Name: '', reference1Mobile: '', reference1Relationship: '', reference2Name: '', reference2Mobile: '', reference2Relationship: '',
  coDebtorReference1Name: '', coDebtorReference1Mobile: '', coDebtorReference1Relationship: '', coDebtorReference2Name: '', coDebtorReference2Mobile: '', coDebtorReference2Relationship: '',
  status: 1, notes: ''
};
const emptyMotorcycleDelivery = {
  creditApplicationId: '',
  deliveryDate: `${today}T09:00`,
  responsibleAdvisor: '',
  vin: '',
  chassisNumber: '',
  engineNumber: '',
  plate: '',
  deliveryMileage: '',
  helmetDelivered: false,
  soatDelivered: false,
  registrationDelivered: false,
  warrantyManualDelivered: false,
  deliveryCertificateSigned: false,
  preDeliveryChecklistCompleted: false,
  deliveryProtocol: '',
  deliveryPhotoDataUrl: '',
  deliveryPhotoFileName: '',
  firstServiceScheduledAt: '',
  status: 1,
  notes: ''
};
const emptyCollectionOrder = {
  creditApplicationId: '',
  dueDate: today,
  vehicleAmount: 0,
  documentsAmount: 0,
  advanceAmount: 0,
  paidAmount: 0,
  status: 1,
  notes: ''
};
const emptyProcedure = {
  creditApplicationId: '',
  salesPointId: '',
  type: 1,
  status: 1,
  startDate: today,
  estimatedDate: '',
  completedAt: '',
  responsible: '',
  thirdParty: '',
  notifyCustomer: true,
  customerNotifiedAt: '',
  notes: ''
};

function fullFirstNames(firstName?: string, middleName?: string, fallback?: string) {
  const value = [firstName, middleName].filter(Boolean).join(' ').trim();
  return value || fallback || '';
}

function fullLastNames(lastName?: string, secondLastName?: string, fallback?: string) {
  const value = [lastName, secondLastName].filter(Boolean).join(' ').trim();
  return value || fallback || '';
}

function normalizeSearch(value?: string | null) {
  return (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function isNavItemActive(item: NavItem, pathname: string) {
  return item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function isNavGroupActive(group: NavGroup, pathname: string) {
  return group.items.some((item) => isNavItemActive(item, pathname));
}

function Layout() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const muiTheme = useTheme();
  const isDesktop = useMediaQuery(muiTheme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moduleSearchOpen, setModuleSearchOpen] = useState(false);
  const [moduleSearch, setModuleSearch] = useState('');
  const canManageCredit = user?.roles.some((role) => role === 'Administrador' || role === 'Supervisor' || role === 'Aprobador de créditos') ?? false;
  const isCreditApproverOnly = user?.roles.includes('Aprobador de créditos') && !user.roles.some((role) => role === 'Administrador' || role === 'Supervisor' || role === 'Vendedor');
  const visibleNavGroups = useMemo(() => (isCreditApproverOnly ? navGroups.filter((group) => group.key === 'credito') : navGroups).map((group) => ({ ...group, items: group.items
    .filter((item) => !item.managerOnly || canManageCredit)
    .filter((item) => !isCreditApproverOnly || item.to === '/tablero-creditos' || item.to === '/solicitudes-credito')
    .map((item) => item.to === '/' ? { ...item, label: canManageCredit ? 'Tablero del equipo' : 'Mi trabajo' } : item)
  })), [canManageCredit, isCreditApproverOnly]);
  const activeGroup = visibleNavGroups.find((group) => isNavGroupActive(group, location.pathname));
  const activeItem = activeGroup?.items.find((item) => isNavItemActive(item, location.pathname));
  const activeGroupKey = activeGroup?.key ?? 'comercial';
  const moduleMatches = visibleNavGroups.flatMap((group) => group.items
    .filter((item) => !item.locked && normalizeSearch(`${item.label} ${group.label}`).includes(normalizeSearch(moduleSearch)))
    .map((item) => ({ ...item, group: group.label })));
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => Object.fromEntries(visibleNavGroups.map((group) => [group.key, group.key === activeGroupKey])));
  useEffect(() => {
    setOpenGroups((current) => ({ ...current, [activeGroupKey]: true }));
  }, [activeGroupKey]);
  const closeMobileNav = () => setMobileOpen(false);
  const openModuleSearch = () => { setModuleSearch(''); setModuleSearchOpen(true); };
  const goToModule = (to: string) => { setModuleSearchOpen(false); closeMobileNav(); navigate(to); };
  const navButtonSx = (active = false) => ({
    justifyContent: 'flex-start',
    my: .18,
    width: '100%',
    px: 1.35,
    py: 1,
    minHeight: 42,
    color: uiHeroText,
    borderRadius: 2,
    fontWeight: 800,
    fontSize: 13.5,
    textAlign: 'left',
    '& .MuiButton-startIcon': { color: 'inherit', minWidth: 24 },
    ...(active ? {
      bgcolor: uiPrimary,
      color: '#fff',
      boxShadow: `inset 3px 0 0 ${uiAccent}`
    } : {}),
    '&:hover': {
      bgcolor: active ? uiPrimaryDark : uiNavyLight,
      color: uiSurface
    },
    '&.Mui-focusVisible': { outlineColor: uiAccent }
  });
  const navGroupSx = (active = false) => ({
    justifyContent: 'flex-start',
    width: '100%',
    px: 1.25,
    py: .95,
    minHeight: 40,
    borderRadius: 2,
    color: uiSurface,
    bgcolor: active ? alpha(uiSurface, .10) : 'transparent',
    border: `1px solid ${active ? alpha(uiSurface, .20) : 'transparent'}`,
    fontWeight: 900,
    textAlign: 'left',
    '& .MuiButton-startIcon': { color: 'inherit', minWidth: 26 },
    '& .MuiButton-endIcon': { ml: 'auto', color: 'inherit' },
    '&:hover': { bgcolor: uiNavyLight },
    '&.Mui-focusVisible': { outlineColor: uiAccent }
  });
  const drawerContent = <>
    <Toolbar sx={{ px: 2, minHeight: 92 }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0, width: '100%', p: 1.25, borderRadius: 2, bgcolor: alpha(uiSurface, .07) }}>
        <Box sx={{
          width: 42,
          height: 42,
          borderRadius: 2.2,
          display: 'grid',
          placeItems: 'center',
          bgcolor: uiPrimary,
          border: '1px solid rgba(255,255,255,.20)',
          color: '#fff',
          fontWeight: 900,
          fontSize: 20, flexShrink: 0
        }}>E</Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography fontSize={16} fontWeight={850} color="#fff" noWrap>EnMarcha CRM</Typography>
          <Typography variant="caption" color={uiHeroText} noWrap>Gestión comercial y crédito</Typography>
        </Box>
      </Stack>
    </Toolbar>
    <Divider sx={{ borderColor: alpha(uiSurface, .16) }} />
    <Stack component="nav" aria-label="Menú principal" sx={{ px: 1.1, py: 1.35, flex: 1, overflowY: 'auto' }}>
      {visibleNavGroups.map((group) => {
        const active = isNavGroupActive(group, location.pathname);
        const open = openGroups[group.key] ?? false;
        return <Box key={group.key} sx={{ mb: .45 }}>
          <Button
            startIcon={group.icon}
            endIcon={open ? <ExpandMore fontSize="small" /> : <ChevronRight fontSize="small" />}
            aria-expanded={open}
            onClick={() => setOpenGroups((current) => ({ ...current, [group.key]: !open }))}
            sx={navGroupSx(active)}
          >
            {group.label}
          </Button>
          {open && <Stack sx={{ mt: .25, ml: 1.1, pl: .9, borderLeft: `1px solid ${alpha(uiSurface, active ? .28 : .15)}` }}>
            {group.items.map((item) => {
              const itemActive = isNavItemActive(item, location.pathname);
              return item.locked ? (
                <Tooltip key={item.to} title="Disponible en la siguiente fase de la demostracion" placement="right">
                  <span>
                    <Button disabled startIcon={item.icon} sx={{ ...navButtonSx(false), '&.Mui-disabled': { color: alpha(uiHeroText, .55) } }}>
                      {item.label}
                    </Button>
                  </span>
                </Tooltip>
              ) : (
                <Button key={item.to} component={NavLink} end={item.to === '/'} to={item.to} startIcon={item.icon} onClick={closeMobileNav} sx={navButtonSx(itemActive)}>
                  {item.label}
                </Button>
              );
            })}
          </Stack>}
        </Box>;
      })}
    </Stack>
    <Box sx={{ m: 1.5, p: 1.5, borderRadius: 2, bgcolor: alpha(uiSurface, .08), border: `1px solid ${alpha(uiSurface, .16)}` }}>
      <Typography variant="caption" color={uiHeroText}>Sesión activa</Typography>
      <Typography fontWeight={800} fontSize={13} noWrap>{user?.fullName || user?.email || 'Usuario'}</Typography>
      <Typography color={uiHeroText} fontSize={12} noWrap>{user?.roles.join(', ')}</Typography>
    </Box>
  </>;
  return (
    <Box sx={{ '--crm-drawer-width': `${drawerWidth}px`, display: 'flex', minHeight: '100vh', width: '100%', bgcolor: 'background.default' }}>
      <Drawer
        variant={isDesktop ? 'permanent' : 'temporary'}
        open={isDesktop || mobileOpen}
        onClose={closeMobileNav}
        ModalProps={{ keepMounted: true }}
        PaperProps={{ sx: { width: { xs: 'min(88vw, 272px)', md: drawerWidth }, borderRadius: 0, borderRight: `1px solid ${uiNavyDeep}`, background: `linear-gradient(165deg, ${uiNavy}, ${uiNavyDeep} 88%)`, color: uiSurface } }}
      >
        {drawerContent}
      </Drawer>
      <Box sx={{ flex: 1, minWidth: 0, ml: { xs: 0, md: `${drawerWidth}px` } }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: `1px solid ${uiBorder}`, borderRadius: 0, bgcolor: uiSurface }}>
          <Toolbar sx={{ justifyContent: 'space-between', gap: 1, minHeight: { xs: 58, sm: 64 }, px: { xs: 1.5, sm: 2.5, md: 3 } }}>
            <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
              {!isDesktop && <IconButton aria-label="Abrir menú" aria-expanded={mobileOpen} edge="start" onClick={() => setMobileOpen(true)}><Menu /></IconButton>}
              <Box sx={{ minWidth: 0 }}>
                {activeGroup && <Typography color="text.secondary" fontSize={11.5} noWrap sx={{ display: { xs: 'none', sm: 'block' } }}>{activeGroup.label}</Typography>}
                <Typography fontWeight={800} fontSize={14} noWrap>{activeItem?.label ?? 'EnMarcha CRM'}</Typography>
              </Box>
            </Stack>
            <Stack direction="row" alignItems="center" gap={{ xs: .5, sm: 1 }}>
              <Tooltip title="Buscar un módulo">
                <IconButton aria-label="Buscar un módulo" size="small" onClick={openModuleSearch} sx={{ display: { xs: 'inline-flex', sm: 'none' } }}><Search /></IconButton>
              </Tooltip>
              <Button variant="outlined" size="small" startIcon={<Search />} onClick={openModuleSearch} sx={{ display: { xs: 'none', sm: 'inline-flex' }, borderColor: uiBorder }}>Buscar módulo</Button>
              <NotificationCenter />
              <Tooltip title="Salir">
                <IconButton aria-label="Salir" size="small" onClick={() => navigate('/login', { state: { signOut: true }, replace: true })}><Logout /></IconButton>
              </Tooltip>
            </Stack>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ p: { xs: 1, sm: 2, md: 3 }, width: '100%', maxWidth: 1760, mx: 'auto', boxSizing: 'border-box' }}>
          <Routes>
            <Route path="/" element={isCreditApproverOnly ? <Navigate to="/tablero-creditos" replace /> : <DashboardPage />} />
            <Route path="/clientes" element={<CustomersPage />} />
            <Route path="/clientes/:id" element={<Customer360Page />} />
            <Route path="/productos" element={<ProductsPage />} />
            <Route path="/productos/nuevo" element={<ProductDraftRoute />} />
            <Route path="/productos/:productId/editar" element={<ProductDraftRoute />} />
            <Route path="/inventario" element={<CommercialInventoryPage />} />
            <Route path="/cotizaciones" element={<QuotesPage />} />
            <Route path="/cotizaciones/nueva" element={<NewQuotePage />} />
            <Route path="/tablero-creditos" element={canManageCredit ? <CreditWorkflowBoardPage /> : <Navigate to="/" replace />} />
            <Route path="/solicitudes-credito" element={<CreditApplicationsPage />} />
            <Route path="/solicitudes-credito/nueva" element={<CreditApplicationDraftRoute />} />
            <Route path="/solicitudes-credito/:applicationId/editar" element={<CreditApplicationDraftRoute />} />
            <Route path="/ordenes-recaudo" element={<CollectionOrdersPage />} />
            <Route path="/tramites" element={<ProceduresPage />} />
            <Route path="/entregas" element={<MotorcycleDeliveriesPage />} />
            <Route path="/prospectos" element={<LeadsPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="/actividades" element={<ActivitiesPage />} />
            <Route path="/reportes" element={<CommercialReportsPdfPage />} />
            <Route path="/ingresos" element={<LoginAccessReportPage />} />
            <Route path="/configuracion" element={<SettingsPage />} />
          </Routes>
        </Box>
      </Box>
      <Dialog open={moduleSearchOpen} onClose={() => setModuleSearchOpen(false)} maxWidth="sm" fullWidth aria-labelledby="module-search-title">
        <DialogTitle id="module-search-title">Buscar un módulo</DialogTitle>
        <DialogContent sx={{ pt: '14px !important' }}>
          <Box component="form" onSubmit={(event) => { event.preventDefault(); if (moduleMatches.length) goToModule(moduleMatches[0].to); }}>
            <TextField autoFocus fullWidth label="Nombre del módulo" placeholder="Ej. Cotizaciones" value={moduleSearch}
              onChange={(event) => setModuleSearch(event.target.value)} autoComplete="off" />
            <Stack sx={{ mt: 1.5 }}>
              {moduleMatches.map((item) => <Button key={item.to} type="button" variant="text" startIcon={item.icon}
                onClick={() => goToModule(item.to)} sx={{ justifyContent: 'flex-start', color: uiInk, textAlign: 'left', px: 1.25, py: 1, '&:hover': { bgcolor: uiTint } }}>
                <Box><Typography fontSize={14} fontWeight={750}>{item.label}</Typography><Typography fontSize={12} color="text.secondary">{item.group}</Typography></Box>
              </Button>)}
              {!moduleMatches.length && <Typography color="text.secondary" sx={{ p: 1 }} role="status">No encontramos módulos con ese nombre.</Typography>}
            </Stack>
          </Box>
        </DialogContent>
        <DialogActions><Button onClick={() => setModuleSearchOpen(false)}>Cerrar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

function LockedModulePage() {
  return <Card><CardContent>
    <Stack spacing={1.5} alignItems="flex-start">
      <Chip label="Siguiente fase" color="primary" variant="outlined" />
      <Typography variant="h5" fontWeight={900}>Modulo reservado para la siguiente demostracion</Typography>
      <Typography color="text.secondary">
        Esta opcion esta preparada en el CRM, pero por ahora esta bloqueada para mostrar primero el flujo inicial: dashboard, clientes, productos y cotizaciones.
      </Typography>
    </Stack>
  </CardContent></Card>;
}

function LoginPage() {
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();

  const login = async () => {
    if (loading || !loginName.trim() || !password) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/api/auth/login', { login: loginName.trim(), password });
      setSession(data.accessToken, data.refreshToken, data.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="loginShell">
      <div className="loginBackdrop" aria-hidden="true">
        <div className="loginBackdropSurface">
          <svg className="loginMosaic" viewBox="0 0 500 500" focusable="false">
            <defs>
              <linearGradient id="loginMosaicBlue" x2=".85" y2="1">
                <stop stopColor={uiHeroText} stopOpacity=".48" />
                <stop offset="1" stopColor={uiHeroText} stopOpacity=".14" />
              </linearGradient>
              <linearGradient id="loginMosaicAccent" x2="1" y2="1">
                <stop stopColor={uiAccent} />
                <stop offset="1" stopColor={uiAccent} stopOpacity=".8" />
              </linearGradient>
            </defs>
            <g fill="none" stroke={uiHeroText} strokeWidth="1.4">
              <rect x="291" y="27" width="66" height="66" rx="15" opacity=".32" />
              <rect x="377" y="199" width="66" height="66" rx="15" opacity=".31" />
              <rect x="205" y="113" width="66" height="66" rx="15" opacity=".24" />
              <rect x="119" y="285" width="66" height="66" rx="15" opacity=".25" />
              <rect x="205" y="371" width="66" height="66" rx="15" opacity=".17" />
              <rect x="33" y="371" width="66" height="66" rx="15" opacity=".14" />
            </g>
            <g fill="url(#loginMosaicBlue)">
              <rect x="377" y="113" width="66" height="66" rx="15" />
              <rect x="291" y="113" width="66" height="66" rx="15" opacity=".72" />
              <rect x="291" y="199" width="66" height="66" rx="15" opacity=".85" />
              <rect x="205" y="199" width="66" height="66" rx="15" opacity=".68" />
              <rect x="205" y="285" width="66" height="66" rx="15" opacity=".58" />
              <rect x="119" y="371" width="66" height="66" rx="15" opacity=".49" />
            </g>
            <rect x="377" y="27" width="66" height="66" rx="15" fill="url(#loginMosaicAccent)" />
            <path d="M397 72l23-23m-16 0h16v16" fill="none" stroke={uiNavyDeep} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      <section className="loginStory" aria-label="Acerca de EnMarcha CRM">
        <div className="loginStoryBrand"><span className="loginMark" aria-hidden="true">E</span> EnMarcha CRM</div>
        <div className="loginStoryContent">
          <p className="loginStoryTitle"><strong>Portal de</strong> gestión</p>
          <p className="loginStoryDescription">Gestiona tus cotizaciones, créditos y clientes desde un solo lugar.</p>
          <ul className="loginHighlights">
            {['Cotizaciones en un solo lugar', 'Seguimiento de solicitudes de crédito', 'Todos tus clientes centralizados'].map((item) => (
              <li key={item}><span aria-hidden="true"><Check /></span>{item}</li>
            ))}
          </ul>
        </div>
        <p className="loginStoryFooter">Gestión comercial y crédito</p>
      </section>

      <section className="loginAccess" aria-labelledby="loginTitle">
        <div className="loginAccessContent">
          <div className="loginFormBrand"><span className="loginMark" aria-hidden="true">E</span> EnMarcha <span className="loginBrandSuffix">CRM</span></div>
          <h1 id="loginTitle">Inicia tu sesión</h1>
          <p className="loginIntro">Ingresa tus credenciales para continuar.</p>

          <form className="loginForm" onSubmit={(event) => { event.preventDefault(); void login(); }} aria-busy={loading}>
            <div className="loginField">
              <label htmlFor="crm-username">Nombre de usuario</label>
              <TextField id="crm-username" name="username" fullWidth required autoComplete="username" placeholder="Ingresa tu usuario"
                value={loginName} onChange={(event) => setLoginName(event.target.value)} />
            </div>
            <div className="loginField">
              <label htmlFor="crm-password">Contraseña</label>
              <TextField id="crm-password" name="password" fullWidth required type={showPassword ? 'text' : 'password'}
                autoComplete="current-password" placeholder="Ingresa tu contraseña" value={password}
                onChange={(event) => setPassword(event.target.value)}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">
                  <IconButton type="button" size="small" edge="end" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onMouseDown={(event) => event.preventDefault()} onClick={() => setShowPassword((visible) => !visible)}>
                    {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                  </IconButton>
                </InputAdornment> } }} />
            </div>
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="submit" variant="contained" className="loginSubmit" disableElevation disabled={loading}>
              {loading ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>
          <p className="loginHelp">¿No puedes ingresar? Contacta al administrador de tu empresa.</p>
        </div>
      </section>
    </main>
  );
}

function DashboardPage() {
  const { data, loading, error, reload } = useResource<Dashboard>('/api/dashboard');
  const navigate = useNavigate();
  const canManageTeam = useCanManage();
  const openPipeline = data?.openPipelineValue ?? 0;
  const weightedPipeline = data?.weightedPipelineValue ?? 0;
  const pendingActivities = data?.pendingActivities ?? 0;
  const overdueActivities = data?.overdueActivities ?? 0;
  const todayActivities = data?.todayActivities ?? 0;
  const alertCount = data?.alerts?.length ?? 0;
  const criticalAlerts = data?.alerts?.filter((alert) => alert.severity === 'error').length ?? 0;
  const pipelineCoverage = openPipeline > 0 ? Math.min(100, Math.round((weightedPipeline / openPipeline) * 100)) : 0;
  const followUpPressure = pendingActivities > 0 ? Math.min(100, Math.round((overdueActivities / pendingActivities) * 100)) : 0;
  const attentionTone = criticalAlerts || overdueActivities ? 'error' : alertCount ? 'warning' : 'success';
  return <Stack spacing={3}>
    <Header title={canManageTeam ? 'Tablero del equipo' : 'Mi trabajo'} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <Card><CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1.5}>
        <Box>
          <Typography variant="h6" fontWeight={900}>{canManageTeam ? 'Trabajo de la empresa' : 'Tus pendientes'}</Typography>
          <Typography variant="body2" color="text.secondary">{canManageTeam ? 'Cotizaciones, alertas y actividades del equipo.' : 'Solo tus cotizaciones, alertas y actividades asignadas.'}</Typography>
        </Box>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button variant="outlined" onClick={() => navigate('/cotizaciones')}>Cotizaciones</Button>
          <Button variant="outlined" onClick={() => navigate('/actividades')}>Seguimientos ({pendingActivities})</Button>
          <Button variant="outlined" onClick={() => navigate('/solicitudes-credito')}>Solicitudes</Button>
        </Stack>
      </Stack>
    </CardContent></Card>
    <Card><CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
      <Typography variant="h6" fontWeight={900}>Avance comercial</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Cotizaciones creadas en los últimos 30 días y cómo han avanzado.</Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} gap={1}>
        {([
          ['Cotizadas', data?.funnel?.quotes ?? 0, '/cotizaciones'],
          ['Con seguimiento', data?.funnel?.followedUp ?? 0, '/actividades'],
          ['Con solicitud', data?.funnel?.applications ?? 0, '/solicitudes-credito'],
          ['Aprobadas', data?.funnel?.approved ?? 0, '/solicitudes-credito'],
          ['Entregadas', data?.funnel?.delivered ?? 0, '/solicitudes-credito']
        ] as [string, number, string][]).map(([label, value, url], index) => <Button key={label} variant="outlined" onClick={() => navigate(url)}
          sx={{ flex: 1, minWidth: 0, display: 'block', textAlign: 'left', p: 1.5, borderColor: uiBorder,
            borderTop: '4px solid', borderTopColor: index === 4 ? uiPrimary : index === 3 ? uiNavyLight : uiNavy,
            color: 'text.primary', textTransform: 'none' }}>
          <Typography fontSize={12} color="text.secondary" fontWeight={800}>{label}</Typography>
          <Typography fontSize={22} fontWeight={900}>{value}</Typography>
          {index > 0 && <Typography variant="caption" color="text.secondary">{data?.funnel?.quotes ? `${Math.round(value / data.funnel.quotes * 100)}% de cotizaciones` : '—'}</Typography>}
        </Button>)}
      </Stack>
    </CardContent></Card>
    <Grid container spacing={2}>
      <Grid item xs={12} lg={7}>
        <Card sx={{ height: '100%', background: uiHeroGradient, color: '#fff' }}>
          <CardContent sx={{ p: { xs: 2, md: 3 } }}>
            <Stack spacing={2.25}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1.5}>
                <Box>
                  <Typography color="rgba(255,255,255,.72)" fontWeight={800} fontSize={13}>Resumen ejecutivo</Typography>
                  <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', mt: .5, overflowWrap: 'anywhere' }}>{money(openPipeline)}</Typography>
                  <Typography color="rgba(255,255,255,.76)">Pipeline abierto actual</Typography>
                </Box>
                <StatusChip label={attentionTone === 'success' ? 'Operacion estable' : attentionTone === 'warning' ? 'Requiere seguimiento' : 'Atencion inmediata'} tone={attentionTone} />
              </Stack>
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={4}><DashboardMiniStat label="Ponderado" value={money(weightedPipeline)} /></Grid>
                <Grid item xs={12} sm={4}><DashboardMiniStat label="Clientes activos" value={data?.activeCustomers ?? 0} /></Grid>
                <Grid item xs={12} sm={4}><DashboardMiniStat label="Prospectos abiertos" value={data?.openLeads ?? 0} /></Grid>
              </Grid>
              <Box>
                <Stack direction="row" justifyContent="space-between" gap={1} sx={{ mb: .75 }}>
                  <Typography fontSize={13} color="rgba(255,255,255,.74)">Calidad ponderada del pipeline</Typography>
                  <Typography fontSize={13} fontWeight={900} color="#fff">{pipelineCoverage}%</Typography>
                </Stack>
                <Box sx={{ height: 10, borderRadius: 999, bgcolor: 'rgba(255,255,255,.16)', overflow: 'hidden' }}>
                  <Box sx={{ width: `${pipelineCoverage}%`, height: '100%', bgcolor: uiAccent }} />
                </Box>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Grid>
      <Grid item xs={12} lg={5}>
        <Card sx={{ height: '100%' }}><CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
          <Stack spacing={2}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
              <Box>
                <Typography variant="h6" fontWeight={900}>Salud del seguimiento</Typography>
                <Typography color="text.secondary" fontSize={13}>Actividades pendientes, vencidas y para hoy.</Typography>
              </Box>
              <StatusChip label={`${pendingActivities} pendientes`} tone={pendingActivities ? 'warning' : 'success'} />
            </Stack>
            <Grid container spacing={1.5}>
              <Grid item xs={4}><DashboardMiniStat light label="Pendientes" value={pendingActivities} /></Grid>
              <Grid item xs={4}><DashboardMiniStat light label="Vencidas" value={overdueActivities} tone="error" /></Grid>
              <Grid item xs={4}><DashboardMiniStat light label="Hoy" value={todayActivities} tone="success" /></Grid>
            </Grid>
            <Box>
              <Stack direction="row" justifyContent="space-between" gap={1} sx={{ mb: .75 }}>
                <Typography fontSize={13} color="text.secondary">Presion por vencimientos</Typography>
                <Typography fontSize={13} fontWeight={900}>{followUpPressure}%</Typography>
              </Stack>
              <Box sx={{ height: 10, borderRadius: 999, bgcolor: '#e2e8f0', overflow: 'hidden' }}>
                <Box sx={{ width: `${followUpPressure}%`, height: '100%', bgcolor: overdueActivities ? '#dc2626' : '#16a34a' }} />
              </Box>
            </Box>
          </Stack>
        </CardContent></Card>
      </Grid>
    </Grid>
    <Grid container spacing={2}>
      <Grid item xs={12} md={7}>
        <Card><CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
            <Box>
              <Typography variant="h6" fontWeight={900}>Bandeja de atencion</Typography>
              <Typography variant="body2" color="text.secondary">Documentos, creditos, actividades y clientes que necesitan accion.</Typography>
            </Box>
            <StatusChip label={`${alertCount} pendiente${alertCount === 1 ? '' : 's'}`} tone={criticalAlerts ? 'error' : alertCount ? 'warning' : 'success'} />
          </Stack>
          {data?.alerts?.length ? data.alerts.map((alert) => <Stack key={`${alert.type}${alert.title}${alert.createdAt}`} direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={1.5} sx={{ py: 1.25, borderBottom: '1px solid #edf1f5', '&:last-of-type': { borderBottom: 0 } }}>
            <Stack spacing={.5} sx={{ minWidth: 0 }}>
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                <StatusChip label={alert.severity === 'error' ? 'Prioridad alta' : alert.severity === 'warning' ? 'Prioridad media' : 'Informativa'} tone={alertSeverityTone(alert.severity)} />
                <StatusChip label={alert.type} tone={alertSeverityTone(alert.severity)} />
                <Typography fontWeight={900}>{alert.title}</Typography>
              </Stack>
              <Typography color="text.secondary">{alert.description}</Typography>
              <Typography variant="caption" color="text.secondary">{alert.ownerName && canManageTeam ? `${alert.ownerName} · ` : ''}{new Date(alert.createdAt).toLocaleString()}</Typography>
            </Stack>
            {alert.actionUrl && <Button variant="outlined" sx={{ alignSelf: { xs: 'stretch', md: 'center' } }} onClick={() => navigate(alert.actionUrl!)}>Abrir</Button>}
          </Stack>) : <EmptyState text="Sin notificaciones internas" />}
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} md={5}>
        <Card><CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mb: 1 }}>
            <Box>
              <Typography variant="h6" fontWeight={900}>Actividad reciente</Typography>
              <Typography variant="body2" color="text.secondary">Ultimos movimientos de seguimiento.</Typography>
            </Box>
            <Button variant="outlined" size="small" onClick={() => navigate('/actividades')}>Ver agenda</Button>
          </Stack>
          {data?.recentActivities?.length ? data.recentActivities.map((a) => <Stack key={`${a.title}${a.scheduledAt}`} direction="row" gap={1.25} sx={{ py: 1.1, borderBottom: '1px solid #edf1f5', '&:last-of-type': { borderBottom: 0 } }}>
            <Box sx={{ width: 10, mt: .8, flexShrink: 0, height: 10, borderRadius: '50%', bgcolor: a.status === 3 ? statusColors.success.fg : a.status === 4 ? uiMuted : statusColors.warning.fg }} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>{a.title}</Typography>
              <Typography color="text.secondary" fontSize={13}>{activityStatus(a.status)} - {new Date(a.scheduledAt).toLocaleString()}</Typography>
            </Box>
          </Stack>) : <EmptyState text="Sin actividad reciente" />}
        </CardContent></Card>
      </Grid>
    </Grid>
  </Stack>;
}

function DashboardMiniStat({ label, value, light = false, tone = 'default' }: { label: string; value: ReactNode; light?: boolean; tone?: 'success' | 'warning' | 'error' | 'default' }) {
  const toneColor = tone === 'error' || tone === 'success' || tone === 'warning' ? statusColors[tone].fg : uiNavy;
  return <Box sx={{
    p: 1.5,
    minHeight: 86,
    borderRadius: 2,
    border: light ? `1px solid ${uiBorder}` : '1px solid rgba(255,255,255,.16)',
    bgcolor: light ? uiSoft : 'rgba(255,255,255,.10)'
  }}>
    <Typography fontSize={12} fontWeight={800} color={light ? 'text.secondary' : 'rgba(255,255,255,.72)'}>{label}</Typography>
    <Typography fontWeight={900} sx={{ color: light ? toneColor : '#fff', mt: .45, overflowWrap: 'anywhere' }}>{value}</Typography>
  </Box>;
}

function CustomersPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<Customer[]>('/api/customers', []);
  const [form, setForm] = useRecordForm<Customer>('cliente', rows);
  const [confirm, setConfirm] = useState<Customer>();
  const [notice, setNotice] = useState<Notice>();
  const [search, setSearch] = useState('');
  const [customerView, setCustomerView] = useState('all');
  const canDelete = useCanManage();
  const navigate = useNavigate();
  const customerViewOptions = useMemo(() => [
    { key: 'all', label: 'Todos', count: rows.length },
    { key: 'active', label: 'Activos', count: rows.filter((customer) => customer.status === 1).length },
    { key: 'inactive', label: 'Inactivos', count: rows.filter((customer) => customer.status === 2).length },
    { key: 'suspended', label: 'Suspendidos', count: rows.filter((customer) => customer.status === 3).length },
    { key: 'missingPhone', label: 'Sin telefono', count: rows.filter((customer) => !normalizeSearch(customer.phone)).length }
  ], [rows]);
  const filteredRows = useMemo(() => {
    const term = normalizeSearch(search);
    return rows.filter((customer) => {
      const matchesView =
        customerView === 'all'
        || (customerView === 'active' && customer.status === 1)
        || (customerView === 'inactive' && customer.status === 2)
        || (customerView === 'suspended' && customer.status === 3)
        || (customerView === 'missingPhone' && !normalizeSearch(customer.phone));
      if (!matchesView) return false;
      if (!term) return true;
      const searchable = [
        customer.firstName,
        customer.middleName,
        customer.lastName,
        customer.secondLastName,
        customer.firstNames,
        customer.lastNames,
        customer.name,
        `${customer.firstName ?? ''} ${customer.middleName ?? ''} ${customer.lastName ?? ''} ${customer.secondLastName ?? ''}`,
        `${customer.firstNames ?? ''} ${customer.lastNames ?? ''}`,
        customer.phone,
        customer.phoneCountryCode,
        `${customer.phoneCountryCode ?? ''}${customer.phone ?? ''}`
      ].map(normalizeSearch).join(' ');
      return searchable.includes(term);
    });
  }, [rows, search, customerView]);

  const save = async (payload: typeof emptyCustomer) => {
    const body = {
      ...payload,
      firstNames: fullFirstNames(payload.firstName, payload.middleName, payload.firstNames),
      lastNames: fullLastNames(payload.lastName, payload.secondLastName, payload.lastNames),
      identificationType: payload.identificationType ? Number(payload.identificationType) : null,
      identificationNumber: payload.identificationNumber || null,
      companyName: payload.companyName || null,
      email: payload.email || null,
      phoneCountryCode: payload.phoneCountryCode || '+57',
      phone: payload.phone || null,
      address: payload.address || null,
      city: payload.city || null,
      birthDate: payload.birthDate ? new Date(payload.birthDate).toISOString() : null,
      occupation: payload.occupation || null,
      status: Number(payload.status),
      tags: payload.tags || null,
      notes: payload.notes || null
    };
    const { data } = form.item
      ? await api.put<Customer>(`/api/customers/${form.item.id}`, body)
      : await api.post<Customer>('/api/customers', body);
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    setNotice({ type: 'success', text: form.item ? 'Cliente actualizado.' : 'Cliente creado.' });
  };

  const remove = async () => {
    if (!confirm) return;
    await api.delete(`/api/customers/${confirm.id}`);
    setData(rows.filter((x) => x.id !== confirm.id));
    setNotice({ type: 'success', text: 'Cliente eliminado.' });
    setConfirm(undefined);
  };

  if (form.open) return form.requestedId && !form.item
    ? <RecordFormUnavailable title="Editar cliente" loading={loading} error={error} onBack={() => setForm({ open: false })} />
    : <CustomerEditor key={form.key} form={form} onClose={() => setForm({ open: false })} onSave={save} />;

  return <Stack spacing={3}>
    <Header title="Clientes" action="Nuevo cliente" onAction={() => setForm({ open: true })} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', md: 'center' }} justifyContent="space-between">
          <TextField
            fullWidth
            label="Buscar cliente"
            placeholder="Nombre, apellido o telefono"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment>,
              endAdornment: search ? <InputAdornment position="end"><IconButton size="small" onClick={() => setSearch('')}><Close fontSize="small" /></IconButton></InputAdornment> : undefined
            }}
          />
          <Chip
            variant="outlined"
            label={`${filteredRows.length} de ${rows.length} clientes`}
            sx={{ alignSelf: { xs: 'flex-start', md: 'center' }, flexShrink: 0 }}
          />
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="body2" color="text.secondary" fontWeight={800}>Vistas rapidas</Typography>
          {customerViewOptions.map((option) => <Chip
            key={option.key}
            clickable
            color={customerView === option.key ? 'primary' : 'default'}
            variant={customerView === option.key ? 'filled' : 'outlined'}
            label={`${option.label} (${option.count})`}
            onClick={() => setCustomerView(option.key)}
          />)}
        </Stack>
      </Stack>
    </Paper>
    <CustomersTable key={`${search}|${customerView}`} rows={filteredRows} total={rows.length} filtered={!!search || customerView !== 'all'}
      onView={customer => navigate(`/clientes/${customer.id}`)} onEdit={customer => setForm({ open: true, item: customer })}
      onDelete={canDelete ? customer => setConfirm(customer) : undefined} />
    <ConfirmDialog title="Eliminar cliente" text={`Se eliminara ${confirm?.name}.`} open={!!confirm} onClose={() => setConfirm(undefined)} onConfirm={remove} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function Customer360Page() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useResource<Customer360>(`/api/customers/${id}/summary`);
  const customer = data?.customer;
  const [activityForm, setActivityForm] = useRecordForm<Activity>('seguimiento');
  const [notice, setNotice] = useState<Notice>();

  const saveActivity = async (payload: typeof emptyActivity) => {
    await api.post<Activity>('/api/activities', toActivityPayload(payload));
    setNotice({ type: 'success', text: 'Seguimiento registrado.' });
    reload();
  };

  const customerName = customer ? `${customer.firstNames || customer.name} ${customer.lastNames ?? ''}`.trim() : '';
  const quotes = data?.quotes ?? [];
  const creditApplications = data?.creditApplications ?? [];
  const deals = data?.deals ?? [];
  const activities = data?.activities ?? [];
  const timeline = data?.timeline ?? [];
  const totalQuoted = quotes.reduce((sum, quote) => sum + Number(quote.productPrice || 0), 0);
  const openDeals = deals.filter((deal) => deal.status === 1);
  const openPipelineValue = openDeals.reduce((sum, deal) => sum + Number(deal.value || 0), 0);
  const pendingActivities = activities.filter((activity) => activity.status !== 3 && activity.status !== 4);
  const overdueActivities = pendingActivities.filter((activity) => new Date(activity.scheduledAt).getTime() < Date.now());
  const sortedPendingActivities = [...pendingActivities].sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const nextActivity = sortedPendingActivities.find((activity) => new Date(activity.scheduledAt).getTime() >= Date.now()) ?? sortedPendingActivities[0];
  const latestQuote = [...quotes].sort((a, b) => new Date(b.quoteDate).getTime() - new Date(a.quoteDate).getTime())[0];
  const activeCredit = [...creditApplications].sort((a, b) => new Date(b.submittedAt ?? '').getTime() - new Date(a.submittedAt ?? '').getTime())[0];
  const pendingDocuments = creditApplications.filter((application) => !application.documentationCompleted).length;
  const latestTimeline = timeline[0];
  const completedActivities = activities.filter((activity) => activity.status === 3).length;
  const commercialHealthTone = overdueActivities.length || pendingDocuments ? 'warning' : 'success';
  const primaryDeal = openDeals[0] ?? deals[0];
  const quoteLabel = latestQuote ? `${latestQuote.number} - ${money(latestQuote.productPrice)}` : 'Sin cotizacion';
  const creditLabel = activeCredit ? `${activeCredit.number} - ${creditStatus(activeCredit.status)}` : 'Sin solicitud';
  const nextActionLabel = nextActivity
    ? `${nextActivity.title} - ${new Date(nextActivity.scheduledAt).toLocaleString()}`
    : 'Programar seguimiento';

  if (activityForm.open) {
    if (!customer || activityForm.requestedId) return <RecordFormUnavailable title="Nuevo seguimiento" loading={loading} error={error} onBack={() => setActivityForm({ open: false })} />;
    const seeded = { ...activityForm, item: activityForm.item ?? { ...emptyActivity, title: `Seguimiento: ${customer.name}`, customerId: customer.id } as Activity };
    return <ActivityDialog key={activityForm.key} form={seeded} customers={[customer]} deals={deals} onClose={() => setActivityForm({ open: false })} onSave={saveActivity} />;
  }

  return <Stack spacing={3}>
    <Header
      title={customer ? customerName : 'Cliente 360'}
      onRefresh={reload}
      secondaryAction={{ label: 'Volver', onClick: () => navigate('/clientes') }}
    />
    <StatusBar loading={loading} error={error} />
    {customer && <Paper
      variant="outlined"
      sx={{
        overflow: 'hidden',
        border: 'none',
        bgcolor: uiNavyDeep,
        color: '#fff',
        background: uiHeroGradient,
        boxShadow: uiCardShadow
      }}
    >
      <Box sx={{ p: { xs: 2.25, md: 3 }, background: 'linear-gradient(90deg, rgba(255,255,255,.12), transparent)' }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', lg: 'center' }} gap={2.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ minWidth: 0 }}>
            <Box sx={{
              width: 72,
              height: 72,
              borderRadius: 3,
              bgcolor: 'rgba(255,255,255,.16)',
              border: '1px solid rgba(255,255,255,.22)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontSize: 28,
              fontWeight: 900,
              flexShrink: 0
            }}>
              {(customer.firstName?.[0] || customer.firstNames?.[0] || customer.name?.[0] || 'C').toUpperCase()}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="h4" fontWeight={900} sx={{ color: '#fff', fontSize: { xs: 25, sm: 32, md: 34 }, lineHeight: 1.08, overflowWrap: 'anywhere' }}>{customerName}</Typography>
                <StatusChip label={statusLabel(customer.status)} tone={customer.status === 1 ? 'success' : 'default'} />
                <StatusChip label={commercialHealthTone === 'success' ? 'Gestion al dia' : 'Requiere atencion'} tone={commercialHealthTone} />
              </Stack>
              <Stack direction="row" spacing={1.2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                <Typography color="rgba(255,255,255,.78)" fontWeight={800}>{identificationLabel(customer.identificationType ?? 1)} {customer.identificationNumber || 'sin identificacion'}</Typography>
                {customer.city && <Chip size="small" label={customer.city} sx={{ bgcolor: 'rgba(255,255,255,.14)', color: '#fff', border: '1px solid rgba(255,255,255,.20)' }} />}
                {customer.tags?.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 4).map((tag) => <Chip key={tag} size="small" label={tag} sx={{ bgcolor: alpha(uiHeroText, .14), color: uiSurface, border: `1px solid ${alpha(uiHeroText, .30)}` }} />)}
              </Stack>
            </Box>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ flexShrink: 0 }}>
            {customer.phone && <Button variant="contained" startIcon={<WhatsApp />} href={whatsappUrl(customer.phone)} target="_blank" rel="noreferrer">WhatsApp</Button>}
            {customer.email && <Button variant="outlined" href={`mailto:${customer.email}`} sx={{ color: '#fff', borderColor: 'rgba(255,255,255,.42)', '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,.08)' } }}>Email</Button>}
            <Button variant="contained" startIcon={<AddTask />} onClick={() => setActivityForm({ open: true, item: { ...emptyActivity, title: `Seguimiento: ${customer.name}`, customerId: customer.id } as Activity })} sx={{ bgcolor: uiSurface, color: uiPrimary, '&:hover': { bgcolor: uiTint } }}>Nuevo seguimiento</Button>
          </Stack>
        </Stack>
        <Grid container spacing={1.5} sx={{ mt: 2 }}>
          <Grid item xs={12} sm={6} md={3}><DashboardMiniStat label="Ultima cotizacion" value={quoteLabel} /></Grid>
          <Grid item xs={12} sm={6} md={3}><DashboardMiniStat label="Credito actual" value={creditLabel} /></Grid>
          <Grid item xs={12} sm={6} md={3}><DashboardMiniStat label="Pipeline abierto" value={money(openPipelineValue)} /></Grid>
          <Grid item xs={12} sm={6} md={3}><DashboardMiniStat label="Siguiente accion" value={nextActionLabel} /></Grid>
        </Grid>
      </Box>
    </Paper>}
    {customer && <Grid container spacing={2}>
      <Grid item xs={6} md={2.4}><Metric label="Cotizaciones" value={quotes.length} /></Grid>
      <Grid item xs={6} md={2.4}><Metric label="Valor cotizado" value={money(totalQuoted)} /></Grid>
      <Grid item xs={6} md={2.4}><Metric label="Solicitudes" value={creditApplications.length} /></Grid>
      <Grid item xs={6} md={2.4}><Metric label="Seguimientos" value={`${completedActivities}/${activities.length}`} /></Grid>
      <Grid item xs={12} md={2.4}><Metric label="Pendientes" value={pendingActivities.length + pendingDocuments} /></Grid>
    </Grid>}
    {customer && <Grid container spacing={2}>
      <Grid item xs={12} lg={4}>
        <Card sx={{ height: '100%' }}><CardContent>
          <Customer360SectionHeader title="Datos del cliente" subtitle="Informacion principal" />
          <Stack spacing={1}>
            <InfoLine label="Telefono" value={customer.phone ? `${customer.phoneCountryCode ?? ''} ${customer.phone}` : '-'} />
            <InfoLine label="Email" value={customer.email || '-'} />
            <InfoLine label="Ciudad" value={customer.city || '-'} />
            <InfoLine label="Direccion" value={customer.address || '-'} />
            <InfoLine label="Ocupacion" value={customer.occupation || '-'} />
            <InfoLine label="Empresa / razon comercial" value={customer.companyName || '-'} />
          </Stack>
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} lg={4}>
        <Card sx={{ height: '100%' }}><CardContent>
          <Customer360SectionHeader title="Resumen comercial" subtitle="Estado del proceso" />
          <Stack spacing={1}>
            <InfoLine label="Ultima cotizacion" value={quoteLabel} />
            <InfoLine label="Credito actual" value={creditLabel} />
            <InfoLine label="Negocios abiertos" value={`${openDeals.length} por ${money(openPipelineValue)}`} />
            <InfoLine label="Documentos pendientes" value={pendingDocuments} />
            <InfoLine label="Actividades vencidas" value={overdueActivities.length} />
          </Stack>
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} lg={4}>
        <Card sx={{ height: '100%' }}><CardContent>
          <Customer360SectionHeader title="Siguiente paso" subtitle="Proxima gestion sugerida" />
          {nextActivity ? <Stack spacing={1}>
            <StatusChip label={activityStatus(nextActivity.status)} tone={new Date(nextActivity.scheduledAt).getTime() < Date.now() ? 'warning' : 'default'} />
            <Typography fontWeight={900}>{nextActivity.title}</Typography>
            <Typography color="text.secondary">{new Date(nextActivity.scheduledAt).toLocaleString()}</Typography>
            {nextActivity.description && <Typography color="text.secondary">{nextActivity.description}</Typography>}
          </Stack> : <EmptyState text="Sin seguimiento programado" />}
          {latestTimeline && <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid #edf1f5' }}>
            <Typography variant="caption" color="text.secondary">Ultimo movimiento</Typography>
            <Typography fontWeight={800}>{latestTimeline.title}</Typography>
            <Typography variant="body2" color="text.secondary">{new Date(latestTimeline.occurredAt).toLocaleString()}</Typography>
          </Box>}
        </CardContent></Card>
      </Grid>
    </Grid>}
    <Grid container spacing={2}>
      <Grid item xs={12} xl={7}>
        <Card sx={{ height: '100%' }}><CardContent>
          <Customer360SectionHeader title="Timeline comercial" subtitle="Todo lo que ha pasado con el cliente" action={<Chip size="small" label={`${timeline.length} eventos`} variant="outlined" />} />
          <CustomerTimeline items={timeline} />
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} xl={5}>
        <Stack spacing={2}>
          <Card><CardContent>
            <Customer360SectionHeader title="Cotizaciones" subtitle="Propuestas realizadas" action={<Button size="small" onClick={() => navigate('/cotizaciones')}>Ver todas</Button>} />
            {quotes.length ? quotes.slice(0, 5).map((q) => <Customer360ListItem
              key={q.id}
              title={`${q.number} - ${q.productName}`}
              description={`${new Date(q.quoteDate).toLocaleDateString()} - valida hasta ${new Date(q.validUntil).toLocaleDateString()}`}
              meta={`${money(q.financedAmount)} / ${money(q.estimatedMonthlyPayment)} x ${q.termMonths}`}
            />) : <EmptyState text="Sin cotizaciones" />}
          </CardContent></Card>
          <Card><CardContent>
            <Customer360SectionHeader title="Solicitudes de credito" subtitle="Estudio y documentos" action={<Button size="small" onClick={() => navigate('/solicitudes-credito')}>Ver solicitudes</Button>} />
            {creditApplications.length ? creditApplications.slice(0, 5).map((s) => <Customer360ListItem
              key={s.id}
              title={`${s.number} - ${s.productName}`}
              description={creditStatus(s.status)}
              meta={money(s.motorcycleValue)}
              tone={s.status === 3 ? 'success' : s.status === 4 ? 'error' : 'warning'}
            />) : <EmptyState text="Sin solicitudes" />}
          </CardContent></Card>
        </Stack>
      </Grid>
      <Grid item xs={12} lg={6}>
        <Card><CardContent>
          <Customer360SectionHeader title="Pipeline" subtitle="Negocios asociados" action={<Button size="small" onClick={() => navigate('/pipeline')}>Abrir pipeline</Button>} />
          {primaryDeal && <Box sx={{ mb: 2, p: 1.5, borderRadius: 2, bgcolor: uiSoft, border: `1px solid ${uiBorder}` }}>
            <Stack direction="row" justifyContent="space-between" gap={1} alignItems="center">
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={900} sx={{ overflowWrap: 'anywhere' }}>{primaryDeal.title}</Typography>
                <Typography variant="body2" color="text.secondary">{dealStatus(primaryDeal.status)} - {money(primaryDeal.value)}</Typography>
              </Box>
              <Typography fontWeight={900} color={uiPrimary}>{primaryDeal.closeProbability}%</Typography>
            </Stack>
            <LinearProgress variant="determinate" value={Math.min(100, Math.max(0, primaryDeal.closeProbability))} sx={{ mt: 1, height: 8, borderRadius: 999 }} />
          </Box>}
          {deals.length ? deals.map((d) => <Customer360ListItem key={d.id} title={d.title} description={dealStatus(d.status)} meta={`${money(d.value)} - ${d.closeProbability}%`} />) : <EmptyState text="Sin negocios" />}
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} lg={6}>
        <Card><CardContent>
          <Customer360SectionHeader title="Actividades" subtitle="Seguimiento comercial" action={<Button size="small" onClick={() => navigate('/actividades')}>Ver agenda</Button>} />
          {activities.length ? activities.slice(0, 8).map((a) => <Customer360ListItem
            key={a.id}
            title={a.title}
            description={new Date(a.scheduledAt).toLocaleString()}
            meta={activityStatus(a.status)}
            tone={a.status === 3 ? 'success' : new Date(a.scheduledAt).getTime() < Date.now() ? 'warning' : 'default'}
          />) : <EmptyState text="Sin actividades" />}
        </CardContent></Card>
      </Grid>
    </Grid>
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function Customer360SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={2} sx={{ mb: 1.5 }}>
    <Box>
      <Typography variant="h6" fontWeight={900}>{title}</Typography>
      {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
    </Box>
    {action}
  </Stack>;
}

function Customer360ListItem({ title, description, meta, tone = 'default' }: { title: string; description: string; meta: string; tone?: 'success' | 'warning' | 'error' | 'default' }) {
  const colors = {
    success: statusColors.success.fg,
    warning: statusColors.warning.fg,
    error: statusColors.error.fg,
    default: uiPrimary
  }[tone];
  return <Box sx={{ py: 1.15, borderBottom: `1px solid ${uiBorder}`, '&:last-of-type': { borderBottom: 0 } }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
      <Box sx={{ minWidth: 0 }}>
        <Typography fontWeight={900} sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{description}</Typography>
      </Box>
      <Typography fontWeight={900} sx={{ color: colors, flexShrink: 0, textAlign: { xs: 'left', sm: 'right' } }}>{meta}</Typography>
    </Stack>
  </Box>;
}

function CustomerTimeline({ items }: { items: CustomerTimelineItem[] }) {
  if (!items.length) return <EmptyState text="Sin historial registrado" />;
  return <Stack spacing={0} sx={{ maxHeight: 650, overflow: 'auto', pr: { md: 1 } }}>
    {items.map((item, index) => <Stack key={`${item.type}-${item.relatedId ?? index}-${item.occurredAt}`} direction="row" gap={2} sx={{ position: 'relative', pb: 2 }}>
      <Box sx={{ width: 16, display: 'flex', justifyContent: 'center', position: 'relative' }}>
        <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: timelineColor(item.tone), mt: .9, zIndex: 1, boxShadow: `0 0 0 4px ${timelineColor(item.tone)}22` }} />
        {index < items.length - 1 && <Box sx={{ position: 'absolute', top: 22, bottom: 0, width: 2, bgcolor: '#e5eaf0' }} />}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, borderBottom: index < items.length - 1 ? '1px solid #edf1f5' : 'none', pb: 1.5 }}>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Chip size="small" label={item.type} color={timelineChipColor(item.tone)} variant={item.tone === 'default' || item.tone === 'info' ? 'outlined' : 'filled'} />
          <Typography fontWeight={800}>{item.title}</Typography>
          <Typography variant="caption" color="text.secondary">{new Date(item.occurredAt).toLocaleString()}</Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mt: .5 }}>{item.description}</Typography>
      </Box>
    </Stack>)}
  </Stack>;
}

function ProductsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: rows = [], loading, error, reload, setData } = useResource<Product[]>('/api/products', []);
  const roles = useAuthStore((s) => s.user?.roles ?? []);
  const isGlobalAdmin = useAuthStore((s) => s.user?.email?.toLowerCase() === 'admin@demo.com');
  const companyId = useAuthStore((s) => s.user?.email?.toLowerCase() === 'admin@demo.com'
    ? s.activeCompanyId ?? s.user.companyId : s.user?.companyId);
  const [confirm, setConfirm] = useState<Product>();
  const [notice, setNotice] = useState<Notice>();
  const [importing, setImporting] = useState(false);
  const canManage = useCanManage();
  const canBulkImport = roles.includes('Administrador');
  const savedProduct = (location.state as { productSaved?: 'created' | 'updated' } | null)?.productSaved;
  useEffect(() => {
    if (!savedProduct) return;
    setNotice({ type: 'success', text: savedProduct === 'updated' ? 'Producto actualizado.' : 'Producto creado.' });
    navigate('/productos', { replace: true, state: null });
  }, [savedProduct, navigate]);

  const remove = async () => {
    if (!confirm) return;
    const { data } = await api.delete<Product>(`/api/products/${confirm.id}`);
    setData(rows.map((x) => x.id === data.id ? data : x));
    setNotice({ type: 'success', text: 'Producto inactivado.' });
    setConfirm(undefined);
  };

  const downloadImportTemplate = async () => {
    try {
      const response = await api.get('/api/products/import-template', { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'plantilla_productos.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const importProducts = async (file?: File) => {
    if (!file) return;
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post<ProductImportResult>('/api/products/import', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      await reload();
      const errorText = data.totalErrors > 0 ? ` Errores: ${data.errors.slice(0, 3).join(' | ')}${data.totalErrors > 3 ? '...' : ''}` : '';
      setNotice({
        type: data.totalErrors > 0 ? 'info' : 'success',
        text: `Carga finalizada. Creados: ${data.created}. Actualizados: ${data.updated}.${errorText}`
      });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    } finally {
      setImporting(false);
    }
  };

  return <Stack spacing={3}>
    <Header title="Productos" action={canManage ? 'Nuevo producto' : undefined} onAction={() => navigate('/productos/nuevo')} onRefresh={reload} />
    {canBulkImport && <ErpProductSync key={companyId} companyId={companyId} canConfigureErp={isGlobalAdmin} onSynced={reload} />}
    {canBulkImport && <Card><CardContent>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} gap={1.5}>
        <Box>
          <Typography fontWeight={900}>Carga masiva de productos</Typography>
          <Typography color="text.secondary" fontSize={13}>Importa fichas al catálogo local con la plantilla CSV. Esta carga no cambia los precios oficiales del ERP.</Typography>
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
          <Button variant="outlined" startIcon={<Download />} onClick={() => void downloadImportTemplate()}>Descargar plantilla</Button>
          <Button component="label" variant="contained" startIcon={<UploadFile />} disabled={importing}>
            {importing ? 'Subiendo...' : 'Subir productos'}
            <input hidden type="file" accept=".csv,text/csv" onChange={(e) => {
              const file = e.target.files?.[0];
              e.currentTarget.value = '';
              void importProducts(file);
            }} />
          </Button>
        </Stack>
      </Stack>
    </CardContent></Card>}
    <StatusBar loading={loading} error={error} />
    <CompactRecordsTable label="Productos" searchLabel="Buscar producto" placeholder="Producto, categoría, marca o referencia"
      headers={[['Acciones', 85], ['Producto', 310], ['Fotos', 100], ['Categoría', 160], ['Marca', 145], ['Referencia', 190], ['Características', 260], ['Cargos', 170, 'right'], ['Precio', 150, 'right'], ['Estado', 155]]}
      empty="No hay productos registrados"
      rows={rows.map((r) => ({ id: r.id,
        searchText: [productName(r), r.category, r.brand, r.reference, r.description, r.model, r.line, r.version, r.engineCc, r.year, r.color,
          r.active ? 'Activa' : 'Inactiva', r.erpArticleId ? 'Sincronizado ERP' : r.price <= 0 ? 'Pendiente precio' : ''].join(' '),
        cells: [
        <Actions onEdit={canManage ? () => navigate(`/productos/${encodeURIComponent(r.id)}/editar`) : undefined} onDelete={canManage && r.active ? () => setConfirm(r) : undefined} />,
        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
          <ProductPhotoThumb photo={(r.photos ?? []).find((photo) => photo.isQuoteDefault) ?? (r.photos ?? [])[0]} size={36} />
          <Box sx={{ minWidth: 0 }}>
            <Tooltip title={productName(r)}><Typography fontWeight={900} sx={{ fontSize: 12.5, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{productName(r)}</Typography></Tooltip>
            <Typography color="text.secondary" sx={{ fontSize: 11.5, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.description ? 'Con descripcion' : 'Sin descripcion'}</Typography>
          </Box>
        </Stack>,
        <Stack direction="row" spacing={.5} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip size="small" label={`${r.photos?.length ?? 0}`} variant="outlined" />
          {(r.photos ?? []).some((photo) => photo.isQuoteDefault) && <Chip size="small" color="success" label="PDF" />}
        </Stack>,
        r.category,
        r.brand,
        r.reference,
        [r.model, r.line, r.version, r.engineCc ? `${r.engineCc} cc` : undefined, r.year, r.color].filter(Boolean).join(' / '),
        <Stack spacing={0.15} sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
          <Typography sx={{ fontSize: 12.5 }}>{money((r.soat ?? 0) + (r.registrationFee ?? 0) + (r.taxes ?? 0))}</Typography>
          <Typography color="text.secondary" sx={{ fontSize: 11.5, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>S {money(r.soat ?? 0)} · M {money(r.registrationFee ?? 0)}</Typography>
        </Stack>,
        <Stack spacing={0.15} sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
          <Typography sx={{ fontSize: 12.5 }}>{r.erpArticleId ? 'Consultar en ERP' : r.price > 0 ? money(r.price) : 'Sin precio'}</Typography>
          {!r.erpArticleId && isApplianceCategoryName(r.category) && (r.salesPointPrices?.length ?? 0) > 0 && <Typography color="text.secondary" sx={{ fontSize: 11.5, lineHeight: 1.2 }}>{r.salesPointPrices.length} sede(s)</Typography>}
        </Stack>,
        r.erpArticleId ? <Stack direction="row" flexWrap="wrap" gap={.5}>
          <StatusChip label="Sincronizado ERP" tone="info" />
          {!r.active && <StatusChip label="Inactiva" tone="default" />}
        </Stack> : r.price <= 0
          ? <StatusChip label="Pendiente precio" tone="warning" />
          : <StatusChip label={r.active ? 'Activa' : 'Inactiva'} tone={r.active ? 'success' : 'default'} />
      ] }))}
    />
    <ConfirmDialog title="Inactivar producto" text={`Se inactivara ${confirm ? productName(confirm) : ''}. Las cotizaciones existentes conservaran el historial.`} open={!!confirm} onClose={() => setConfirm(undefined)} onConfirm={remove} confirmLabel="Inactivar" />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function ProductDraftRoute() {
  const { productId } = useParams();
  const canManage = useCanManage();
  return canManage ? <ProductDraftResource key={productId ?? 'new'} productId={productId} /> : <Navigate replace to="/productos" />;
}

function ProductDraftResource({ productId }: { productId?: string }) {
  const navigate = useNavigate();
  const products = useResource<Product[]>(productId ? '/api/products' : '');
  const categories = useResource<ProductCategory[]>('/api/product-categories');
  const salesPoints = useResource<SalesPoint[]>('/api/sales-points');
  const resources = productId ? [categories, salesPoints, products] : [categories, salesPoints];
  const loadError = resources.find((resource) => resource.error)?.error;
  const loading = resources.some((resource) => resource.loading);
  const product = products.data?.find((item) => item.id === productId);
  const title = productId ? 'Editar producto' : 'Nuevo producto';
  useEffect(() => { window.scrollTo(0, 0); }, []);

  if (loadError || loading || (productId && !product)) return <Stack spacing={2}>
    <Header title={title} secondaryAction={{ label: 'Volver a productos', onClick: () => navigate('/productos', { replace: true }) }} />
    {loadError ? <Alert severity="error" action={<Button color="inherit" onClick={() => resources.forEach((resource) => void resource.reload())}>Reintentar</Button>}>
      No se pudo preparar el formulario. {loadError}
    </Alert> : loading ? <LinearProgress aria-label="Cargando datos del producto" /> : <Alert severity="warning">El producto no está disponible.</Alert>}
  </Stack>;

  const save = async (payload: typeof emptyProduct) => {
    const body = {
      ...payload,
      description: payload.description || null,
      line: payload.line || null,
      version: payload.version || null,
      engineCc: payload.engineCc === '' ? null : Number(payload.engineCc),
      year: payload.year === '' ? null : Number(payload.year),
      color: payload.color || null,
      price: Number(payload.price),
      soat: Number(payload.soat),
      registrationFee: Number(payload.registrationFee),
      taxes: Number(payload.taxes),
      technicalSheet: payload.technicalSheet || null,
      priceValidFrom: payload.priceValidFrom || null,
      active: Boolean(payload.active),
      salesPointPrices: isApplianceCategoryName(payload.category)
        ? (payload.salesPointPrices ?? [])
          .filter((price) => price.salesPointId && Number(price.price) > 0)
          .map((price) => ({
            salesPointId: price.salesPointId,
            price: Number(price.price),
            priceValidFrom: price.priceValidFrom || null,
            active: Boolean(price.active)
          }))
        : []
    };
    const { data } = productId
      ? await api.put<Product>(`/api/products/${encodeURIComponent(productId)}`, body)
      : await api.post<Product>('/api/products', body);
    return data;
  };

  return <ProductEditor product={product} categories={(categories.data ?? []).filter((category) => category.active)}
    salesPoints={(salesPoints.data ?? []).filter((point) => point.active)} onSave={save}
    onSaved={() => navigate('/productos', { replace: true, state: { productSaved: productId ? 'updated' : 'created' } })} />;
}

function CommercialInventoryPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<CommercialInventory[]>('/api/commercial-inventory', []);
  const { data: summary = [], reload: reloadSummary } = useResource<CommercialInventorySummary[]>('/api/commercial-inventory/summary', []);
  const { data: products = [], loading: productsLoading, error: productsError } = useResource<Product[]>('/api/products', []);
  const { data: salesPoints = [], loading: pointsLoading, error: pointsError } = useResource<SalesPoint[]>('/api/sales-points', []);
  const { data: customers = [] } = useResource<Customer[]>('/api/customers', []);
  const { data: quotes = [] } = useResource<Quote[]>('/api/quotes', []);
  const { data: applications = [] } = useResource<CreditApplication[]>('/api/credit-applications', []);
  const [form, setForm] = useRecordForm<CommercialInventory>('unidad', rows);
  const [reserveForm, setReserveForm] = useState<FormMode<CommercialInventory>>({ open: false });
  const [notice, setNotice] = useState<Notice>();
  const canManage = useCanManage();

  const refreshAll = async () => {
    await Promise.all([reload(), reloadSummary()]);
  };

  const save = async (payload: typeof emptyCommercialInventory) => {
    const body = {
      ...payload,
      vin: payload.vin || null,
      chassisNumber: payload.chassisNumber || null,
      engineNumber: payload.engineNumber || null,
      plate: payload.plate || null,
      color: payload.color || null,
      mileage: payload.mileage === '' ? null : Number(payload.mileage),
      status: Number(payload.status),
      notes: payload.notes || null
    };
    const { data } = form.item
      ? await api.put<CommercialInventory>(`/api/commercial-inventory/${form.item.id}`, body)
      : await api.post<CommercialInventory>('/api/commercial-inventory', body);
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    await reloadSummary();
    setNotice({ type: 'success', text: form.item ? 'Unidad actualizada.' : 'Unidad registrada.' });
  };

  const reserve = async (payload: typeof emptyInventoryReservation) => {
    if (!reserveForm.item) return;
    const body = {
      customerId: payload.customerId || null,
      quoteId: payload.quoteId || null,
      creditApplicationId: payload.creditApplicationId || null,
      reservationExpiresAt: payload.reservationExpiresAt || null,
      notes: payload.notes || null
    };
    const { data } = await api.post<CommercialInventory>(`/api/commercial-inventory/${reserveForm.item.id}/reserve`, body);
    setData(rows.map((x) => x.id === data.id ? data : x));
    await reloadSummary();
    setNotice({ type: 'success', text: 'Unidad separada contra disponibilidad.' });
    setReserveForm({ open: false });
  };

  const quickAction = async (item: CommercialInventory, action: 'release' | 'sell') => {
    const { data } = await api.post<CommercialInventory>(`/api/commercial-inventory/${item.id}/${action}`);
    setData(rows.map((x) => x.id === data.id ? data : x));
    await reloadSummary();
    setNotice({ type: 'success', text: action === 'release' ? 'Separacion liberada.' : 'Unidad marcada como vendida.' });
  };

  if (form.open) {
    const close = () => setForm({ open: false });
    const pending = productsLoading || pointsLoading || (!!form.requestedId && !form.item && loading);
    const formError = productsError || pointsError || (form.requestedId && !form.item ? error : undefined);
    if (!canManage || pending || formError || (form.requestedId && !form.item)) return <RecordFormUnavailable
      title={form.requestedId ? 'Editar unidad de inventario' : 'Nueva unidad de inventario'} loading={canManage && pending}
      error={canManage ? formError : 'No tienes permiso para gestionar unidades de inventario.'} onBack={close} />;
    return <CommercialInventoryDialog form={form} products={products.filter((x) => x.active || x.id === form.item?.productId)}
      salesPoints={salesPoints.filter((x) => x.active || x.id === form.item?.salesPointId)} onClose={close} onSave={save} />;
  }

  return <Stack spacing={3}>
    <Header title="Inventario comercial" action={canManage ? 'Nueva unidad' : undefined} onAction={() => setForm({ open: true })} onRefresh={refreshAll} />
    <StatusBar loading={loading} error={error} />
    <Grid container spacing={2}>
      {summary.slice(0, 6).map((item) => <Grid item xs={12} md={6} lg={4} key={`${item.productId}-${item.salesPointId}`}>
        <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
          <Typography fontWeight={900}>{item.productName}</Typography>
          <Typography variant="body2" color="text.secondary">{item.salesPointName}</Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
            <Chip size="small" color="success" label={`Disp. ${item.available}`} />
            <Chip size="small" color="warning" label={`Sep. ${item.reserved}`} />
            <Chip size="small" variant="outlined" label={`Usadas ${item.used}`} />
            <Chip size="small" variant="outlined" label={`Vend. ${item.sold}`} />
          </Stack>
        </Paper>
      </Grid>)}
      {summary.length === 0 && <Grid item xs={12}><Alert severity="info">Aun no hay inventario registrado por sede.</Alert></Grid>}
    </Grid>
    <EntityTable
      headers={['Producto', 'Sede', 'Seriales', 'Tipo', 'Estado', 'Reserva', 'Acciones']}
      empty="No hay unidades de inventario registradas"
      rows={rows.map((r) => [
        <Row primary={r.productName} secondary={r.color || 'Sin color'} />,
        r.salesPointName,
        <Stack spacing={.4}>
          <Typography variant="body2">Chasis: {r.chassisNumber || '-'}</Typography>
          <Typography variant="body2">Motor: {r.engineNumber || '-'}</Typography>
          <Typography variant="body2">Placa: {r.plate || '-'}</Typography>
        </Stack>,
        <Row primary={r.isUsed ? 'Usada' : 'Nueva'} secondary={r.mileage != null ? `${r.mileage} km` : r.vin || 'Sin VIN'} />,
        <StatusChip label={inventoryStatus(r.status)} tone={inventoryTone(r.status, r.reservationExpired)} />,
        <Row
          primary={r.reservedCustomerName || r.reservedQuoteNumber || r.reservedCreditApplicationNumber || 'Sin separacion'}
          secondary={r.reservationExpiresAt ? `Vence ${new Date(r.reservationExpiresAt).toLocaleDateString()}` : r.notes || ''}
        />,
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Actions onEdit={canManage ? () => setForm({ open: true, item: r }) : undefined} />
          {(r.status === 1 || r.status === 4) && <Button size="small" variant="outlined" onClick={() => setReserveForm({ open: true, item: r })}>Separar</Button>}
          {r.status === 2 && <Button size="small" variant="outlined" color="inherit" onClick={() => void quickAction(r, 'release')}>Liberar</Button>}
          {(r.status === 1 || r.status === 2 || r.status === 4) && <Button size="small" variant="contained" onClick={() => void quickAction(r, 'sell')}>Vendida</Button>}
        </Stack>
      ])}
    />
    <InventoryReservationDialog form={reserveForm} customers={customers} quotes={quotes} applications={applications} onClose={() => setReserveForm({ open: false })} onSave={reserve} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function QuotesPage() {
  const currentUser = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const arrivingQuote = (location.state as { createdQuote?: Quote } | null)?.createdQuote;
  const { data: rows = [], loading, error, reload } = useResource<Quote[]>('/api/quotes', []);
  const { data: customers = [] } = useResource<Customer[]>('/api/customers', []);
  const [analysis, setAnalysis] = useState<CustomerAiAnalysis>();
  const [analysisPhone, setAnalysisPhone] = useState<string>();
  const [previewQuote, setPreviewQuote] = useState(arrivingQuote);
  const [followUpQuote, setFollowUpQuote] = useState<Quote>();
  const [notice, setNotice] = useState<Notice | undefined>(arrivingQuote ? { type: 'success', text: 'Cotización creada. Revisa la vista previa antes de descargar o imprimir.' } : undefined);

  useEffect(() => {
    if (arrivingQuote) navigate('/cotizaciones', { replace: true, state: null });
  }, [arrivingQuote, navigate]);

  const downloadPdf = async (quote: Quote) => {
    const { data } = await api.get<Blob>(`/api/quotes/${quote.id}/pdf?t=${Date.now()}`, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${quote.number}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const analyzeCustomer = async (customerId: string, phone?: string) => {
    try {
      const { data } = await api.get<CustomerAiAnalysis>(`/api/customers/${customerId}/ai-analysis`);
      setAnalysis(data);
      setAnalysisPhone(phone);
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const saveQuoteFollowUp = async (quote: Quote, payload: QuoteFollowUp) => {
    try {
      await api.post(`/api/quotes/${quote.id}/follow-up`, payload);
      await reload();
      setNotice({ type: 'success', text: 'Seguimiento registrado.' });
    } catch (reason) {
      throw new Error(apiError(reason));
    }
  };

  return <Stack spacing={3}>
    <Header title="Cotizaciones" action="Nueva cotización" onAction={() => navigate('/cotizaciones/nueva')} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <QuotesTable rows={rows} onPreview={setPreviewQuote} onFollowUp={setFollowUpQuote}
      currentUserEmail={currentUser?.email} showTeam={currentUser?.roles.some(role => role === 'Administrador' || role === 'Supervisor') ?? false}
      onAnalyze={quote => analyzeCustomer(quote.customerId, customers.find(customer => customer.id === quote.customerId)?.phone)} />
    <QuotePdfPreviewDialog quote={previewQuote} onClose={() => setPreviewQuote(undefined)} onDownload={downloadPdf} />
    <QuoteFollowUpDialog quote={followUpQuote} onClose={() => setFollowUpQuote(undefined)} onSave={saveQuoteFollowUp} />
    <AiAnalysisDialog analysis={analysis} phone={analysisPhone} onClose={() => { setAnalysis(undefined); setAnalysisPhone(undefined); }} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function NewQuotePage() {
  const currentUser = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const catalogStatus = useResource<{ enabled: boolean }>('/api/quotes/erp-catalog/status');
  const erpCatalog = catalogStatus.data?.enabled === true;
  const productResource = useResource<Product[]>(catalogStatus.data?.enabled === false ? '/api/products' : '');
  const categoryResource = useResource<ProductCategory[]>('/api/product-categories');
  const chargeResource = useResource<QuoteChargeConcept[]>('/api/quote-charge-concepts');
  const salesPointResource = useResource<QuoteSalesPoint[]>('/api/quotes/sales-points');
  const { data: whatsApp } = useResource<{ enabled: boolean; testMode: boolean }>('/api/quotes/whatsapp');
  const resources = [catalogStatus, categoryResource, chargeResource, salesPointResource, ...(catalogStatus.data?.enabled === false ? [productResource] : [])];
  const loadError = resources.find((resource) => resource.error)?.error;
  const products = (productResource.data ?? []).filter((product) => product.active);
  const productCategories = (categoryResource.data ?? []).filter((category) => category.active);
  const quoteChargeConcepts = (chargeResource.data ?? []).filter((concept) => concept.active);
  const quoteSalesPoints = salesPointResource.data ?? [];

  const save = async (payload: typeof emptyQuote) => {
    const customerFirstName = payload.customerFirstName.trim();
    const customerLastName = payload.customerLastName.trim();
    const phoneDigits = (payload.phoneNumber ?? '').replace(/\D/g, '');
    if (!customerFirstName) throw new Error('El primer nombre del cliente es obligatorio.');
    if (!customerLastName) throw new Error('El primer apellido del cliente es obligatorio.');
    if (!phoneDigits) throw new Error('El telefono del cliente es obligatorio.');
    const activeChargeConcepts = normalizedQuoteChargeConcepts(quoteChargeConcepts);
    const selected = (item: typeof emptyQuoteItem) => quoteItemProduct(item, products);
    if (erpCatalog && payload.items.some(item => !item.erpProduct?.erpArticleId))
      throw new Error('Selecciona un producto sincronizado en cada fila o quita las filas vacías.');
    if (erpCatalog && payload.items.some(item => !validErpQuotePrice(item.productPrice)))
      throw new Error('Ingresa un precio válido y mayor a cero por cada artículo.');
    const bundle = isQuoteBundle(payload.items, payload.items.flatMap(item => selected(item) ?? []), productCategories);
    const globalPayment = payload.bundlePayment;
    if (bundle && !payload.isCash) {
      const maximum = Math.min(...payload.items.map(item => quoteTermLimit(selected(item)?.category)));
      if (!globalPayment.terms.length || globalPayment.terms.some(term => !Number.isInteger(term) || term < 1 || term > maximum))
        throw new Error(`Seleccione un plazo entre 1 y ${maximum} cuotas para esta cotización.`);
      if (globalPayment.downPayment < 0 || globalPayment.extraPayment < 0) throw new Error('La inicial y la extra no pueden ser negativas.');
      if (Math.abs(globalPayment.initialPaymentSchedule.reduce((sum, p) => sum + Number(p.amount), 0) - globalPayment.extraPayment) > .01)
        throw new Error('El plan de pagos debe sumar exactamente la cuota extra.');
    }
    const quoteItems = (payload.items?.length ? payload.items : [{ ...emptyQuoteItem, productId: payload.productId, productPrice: 0, downPayment: payload.downPayment, extraPayment: 0, insurance: payload.insurance, administrativeFees: payload.administrativeFees, termMonths: payload.termMonths, monthlyInterestRate: payload.monthlyInterestRate }])
      .filter((item) => item.productId)
      .map((sourceItem) => {
        const item = bundle ? { ...sourceItem, downPayment: 0, extraPayment: 0, initialPaymentSchedule: [], terms: globalPayment.terms, termMonths: globalPayment.terms[0], monthlyInterestRate: globalPayment.monthlyInterestRate } : sourceItem;
        const product = selected(item);
        const chargeTotals = quoteChargeTotals(item, activeChargeConcepts, product);
        if (!payload.isCash && (!item.terms.length || item.terms.some(term => !Number.isInteger(term) || term < 1 || term > quoteTermLimit(product?.category))))
          throw new Error(`Seleccione un plazo entre 1 y ${quoteTermLimit(product?.category)} cuotas.`);
        if (!payload.isCash && (item.downPayment < 0 || item.extraPayment < 0)) throw new Error('La cuota inicial y la cuota extra no pueden ser negativas.');
        const scheduled = item.initialPaymentSchedule.reduce((sum, payment) => sum + Number(payment.amount), 0);
        if (!payload.isCash && Math.abs(scheduled - Number(item.extraPayment)) > 0.01) throw new Error('El plan de pagos debe sumar exactamente la cuota extra.');
        return {
          ...quoteProductRequest(item.productId, product?.erpArticleId),
          productPrice: Number(item.productPrice),
          useManualPrice: Boolean(product?.erpArticleId && item.productPrice !== product.price),
          downPayment: payload.isCash ? 0 : quotePayments(item.downPayment, item.extraPayment).downPayment,
          initialPaymentPaidToday: payload.isCash ? 0 : Number(item.downPayment),
          initialPaymentSchedule: (payload.isCash ? [] : item.initialPaymentSchedule ?? [])
            .filter((payment) => Number(payment.amount) > 0 && payment.dueDate)
            .map((payment) => ({ dueDate: payment.dueDate, amount: Number(payment.amount) })),
          insurance: payload.isCash ? 0 : chargeTotals.insurance,
          administrativeFees: payload.isCash ? 0 : chargeTotals.administrativeFees,
          terms: payload.isCash ? null : item.terms,
          termMonths: payload.isCash ? 0 : item.terms[0],
          monthlyInterestRate: payload.isCash ? 0 : Number(item.monthlyInterestRate),
          inventoryWarehouseCode: item.inventoryWarehouseCode || null,
          inventoryWarehouseName: item.inventoryWarehouseName || null,
          inventoryPresentation: item.inventoryPresentation || null,
          inventorySerialNumber: item.inventorySerialNumber || null,
          inventoryEngineNumber: item.inventoryEngineNumber || null,
          inventoryChassisNumber: item.inventoryChassisNumber || null
        };
      });
    if (!quoteItems.length) throw new Error('Debe agregar al menos un producto.');
    const firstItem = quoteItems[0];
    const body = {
      sendByWhatsApp: payload.sendByWhatsApp,
      isCash: payload.isCash,
      bundlePayment: bundle && !payload.isCash ? {
        downPayment: quotePayments(globalPayment.downPayment, globalPayment.extraPayment).downPayment,
        initialPaymentPaidToday: globalPayment.downPayment,
        initialPaymentSchedule: globalPayment.initialPaymentSchedule,
        terms: globalPayment.terms,
        termMonths: globalPayment.terms[0],
        monthlyInterestRate: globalPayment.monthlyInterestRate
      } : null,
      customerFirstName: quoteCustomerName(payload.customerFirstName).trim(),
      customerMiddleName: quoteCustomerName(payload.customerMiddleName).trim(),
      customerLastName: quoteCustomerName(payload.customerLastName).trim(),
      customerSecondLastName: quoteCustomerName(payload.customerSecondLastName).trim(),
      customerFirstNames: quoteCustomerName(fullFirstNames(payload.customerFirstName, payload.customerMiddleName, payload.customerFirstNames)),
      customerLastNames: quoteCustomerName(fullLastNames(payload.customerLastName, payload.customerSecondLastName, payload.customerLastNames)),
      identificationType: Number(payload.identificationType),
      identificationNumber: payload.identificationNumber || null,
      phoneCountryCode: payload.phoneCountryCode || '+57',
      phoneNumber: payload.phoneNumber || null,
      requirementProfileId: null,
      salesPointId: payload.salesPointId || null,
      salesPointRateId: payload.isCash ? null : payload.salesPointRateId || null,
      ...quoteProductRequest(firstItem.productId, firstItem.erpArticleId),
      items: quoteItems,
      downPayment: firstItem.downPayment,
      insurance: firstItem.insurance,
      administrativeFees: firstItem.administrativeFees,
      termMonths: firstItem.termMonths,
      monthlyInterestRate: firstItem.monthlyInterestRate,
      notes: payload.notes || null
    };
    const { data } = await api.post<Quote>('/api/quotes', body);
    return data;
  };

  if (loadError || resources.some((resource) => resource.loading || !resource.data)) return <Stack spacing={2}>
    <Header title="Nueva cotización" secondaryAction={{ label: 'Volver a cotizaciones', onClick: () => navigate('/cotizaciones') }} />
    {loadError ? <Alert severity="error" action={<Button color="inherit" onClick={() => resources.forEach((resource) => void resource.reload())}>Reintentar</Button>}>
      No se pudo preparar el formulario. {loadError}
    </Alert> : <LinearProgress aria-label="Cargando productos, cargos y sedes" />}
  </Stack>;

  return <QuoteEditor products={products} productCategories={productCategories} quoteChargeConcepts={quoteChargeConcepts} erpCatalog={erpCatalog}
    whatsApp={whatsApp}
    salesPoints={quoteSalesPoints} canChooseSalesPoint={currentUser?.roles.some((role) => role === 'Administrador' || role === 'Supervisor') ?? false}
    onSave={save} onSaved={(quote) => navigate('/cotizaciones', { replace: true, state: { createdQuote: quote } })} />;
}

type CreditWorkflowColumnId = 'initial' | 'bureau' | 'created' | 'documents' | 'approval' | 'signatures' | 'final-review' | 'welcome' | 'closed';

const creditWorkflowColumns: Array<{ id: CreditWorkflowColumnId; step: string; title: string; color: string; description: string }> = [
  { id: 'created', step: '1', title: 'Solicitud creada', color: uiNavy, description: 'Pendiente de verificaciones' },
  { id: 'initial', step: '2', title: 'SIMIT y RUNT', color: '#0369a1', description: 'Consultas e identidad' },
  { id: 'bureau', step: '3', title: 'Datacrédito', color: '#7c3aed', description: 'Cliente y codeudor' },
  { id: 'documents', step: '4', title: 'Soportes', color: '#b45309', description: 'Carga y correcciones' },
  { id: 'approval', step: '5', title: 'Aprobaciones', color: '#c2410c', description: 'Estudio y decisión' },
  { id: 'signatures', step: '6', title: 'Firmas', color: '#2563eb', description: 'Documentos del negocio' },
  { id: 'final-review', step: '7', title: 'Revision final', color: '#4338ca', description: 'Autorizar entrega' },
  { id: 'welcome', step: '8', title: 'Bienvenida', color: '#15803d', description: 'Confirmación y cierre' },
  { id: 'closed', step: '—', title: 'Cerradas', color: '#64748b', description: 'Negadas o desistidas' }
];

function creditWorkflowColumn(application: CreditApplication): CreditWorkflowColumnId {
  if (application.status === 6 || application.status === 9) return 'closed';
  if (application.status === 5 || application.status === 7) {
    if (!application.signaturesCompleted) return 'signatures';
    if (!application.finalReviewApproved) return 'final-review';
    if (application.status === 5) return 'final-review';
    return 'welcome';
  }
  if (application.status === 4) return 'approval';
  const initialReady = application.runtChecked && application.simitChecked && application.identityValidated;
  if (!initialReady) return application.step0ReviewedAt ? 'initial' : 'created';
  const bureauReady = application.creditBureauClientChecked && (!application.coDebtorName || application.creditBureauCoDebtorChecked);
  if (!bureauReady) return 'bureau';
  const documentsStarted = application.status >= 2 || application.documents.some((document) => document.hasFile || document.status > 1);
  if (!documentsStarted) return 'created';
  const documentsReady = application.documentationCompleted;
  if (!documentsReady) return 'documents';
  return 'approval';
}

function creditWorkflowStageDate(application: CreditApplication, column: CreditWorkflowColumnId) {
  const value = column === 'bureau' ? application.step0ReviewedAt
    : column === 'documents' ? application.creditBureauReviewedAt
      : column === 'approval' ? application.submittedAt
        : column === 'signatures' ? application.approvedAt
          : column === 'final-review' ? application.finalReviewAt ?? application.signaturesCompletedAt
            : column === 'welcome' ? application.finalReviewAt
              : application.createdAt;
  return value || application.createdAt;
}

function creditManagerTask(application: CreditApplication): { label: string; tab: 'estudio' | 'proceso' | 'acciones' } | null {
  if ([6, 9].includes(application.status) || (application.status === 7 && application.welcomeCompleted)) return null;
  if (application.status === 4) return { label: 'Decidir crédito', tab: 'estudio' };
  if ([5, 7].includes(application.status)) {
    if (!application.signaturesCompleted) return { label: 'Gestionar firmas', tab: 'proceso' };
    if (!application.finalReviewApproved) return { label: 'Hacer revisión final', tab: 'proceso' };
    if (application.status === 5) return { label: 'Autorizar entrega', tab: 'acciones' };
    return application.welcomeCompleted ? null : { label: 'Registrar bienvenida', tab: 'proceso' };
  }
  if (!application.runtChecked || !application.simitChecked || !application.identityValidated)
    return { label: 'Esperar RUNT, SIMIT e identidad del vendedor', tab: 'estudio' };
  if (!application.creditBureauClientChecked || (application.coDebtorName && !application.creditBureauCoDebtorChecked))
    return { label: 'Registrar Datacrédito', tab: 'proceso' };
  if (application.documentationCompleted) return { label: 'Enviar a estudio', tab: 'estudio' };
  return null;
}

function CreditWorkflowBoardPage() {
  const roles = useAuthStore((state) => state.user?.roles ?? []);
  const canManagePostApproval = roles.includes('Administrador') || roles.includes('Supervisor');
  const { data: applications = [], loading, error, reload, setData } = useResource<CreditApplication[]>('/api/credit-applications/board', []);
  const flashingStatuses = useRecentlyChangedCreditStatuses(applications, loading);
  useLiveCreditApplications(setData);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const normalizedSearch = normalizeSearch(search);
  const visibleApplications = applications.filter((application) => !normalizedSearch || normalizeSearch([
    application.number,
    application.customerName,
    application.identificationNumber,
    application.productName
  ].join(' ')).includes(normalizedSearch));
  const active = applications.filter((application) => ![6, 9].includes(application.status) && !application.welcomeCompleted).length;
  const finished = applications.filter((application) => application.welcomeCompleted).length;
  const attention = applications.filter((application) => application.documents.some((document) => document.status === 4 || document.isExpired)).length;
  const reviewQueue = applications.map((application) => ({ application, task: creditManagerTask(application) }))
    .filter((entry): entry is { application: CreditApplication; task: { label: string; tab: 'estudio' | 'proceso' | 'acciones' } } => entry.task !== null && (canManagePostApproval || ![5, 7].includes(entry.application.status)));

  return <Stack spacing={2.5}>
    <Header title="Tablero de créditos" onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <Grid container spacing={1.5}>
      <Grid item xs={12} sm={6} lg={3}><Metric label="Total solicitudes" value={applications.length} /></Grid>
      <Grid item xs={12} sm={6} lg={3}><Metric label="Procesos activos" value={active} /></Grid>
      <Grid item xs={12} sm={6} lg={3}><Metric label="Requieren atencion" value={attention} /></Grid>
      <Grid item xs={12} sm={6} lg={3}><Metric label="Bienvenida completada" value={finished} /></Grid>
    </Grid>
    <Paper variant="outlined" sx={{ p: 2, borderColor: uiBorder }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={1} sx={{ mb: 1.5 }}>
        <Box>
          <Typography fontWeight={900}>Por revisar ({reviewQueue.length})</Typography>
          <Typography color="text.secondary" fontSize={12}>Las solicitudes que requieren una acción {canManagePostApproval ? 'del supervisor o administrador' : 'del aprobador de créditos'}.</Typography>
        </Box>
      </Stack>
      {reviewQueue.length ? <Stack spacing={1}>
        {reviewQueue.slice(0, 6).map(({ application, task }) => <Stack key={application.id} direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" gap={1} sx={{ p: 1, border: `1px solid ${uiBorder}`, borderRadius: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography fontSize={13} fontWeight={800}>{application.customerName} · {application.number}</Typography>
            <Typography color="text.secondary" fontSize={12}>{task.label}</Typography>
          </Box>
          <Button size="small" variant="outlined" onClick={() => navigate(`/solicitudes-credito?solicitud=${application.id}&tab=${task.tab}`)}>Revisar</Button>
        </Stack>)}
        {reviewQueue.length > 6 && <Typography color="text.secondary" fontSize={12}>Hay {reviewQueue.length - 6} solicitudes más en las columnas de abajo.</Typography>}
      </Stack> : <Typography color="text.secondary" fontSize={13}>No hay decisiones ni verificaciones pendientes.</Typography>}
    </Paper>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" gap={1}>
      <TextField
        size="small"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Buscar solicitud, cliente, cedula o producto"
        InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
        sx={{ width: { xs: '100%', sm: 520 }, bgcolor: '#fff' }}
      />
      <Typography color="text.secondary" fontSize={13} fontWeight={700}>
        Mostrando {visibleApplications.length} de {applications.length} solicitudes
      </Typography>
    </Stack>
    <Box sx={{
      display: 'grid',
      gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' },
      gap: 1.5,
      alignItems: 'start'
    }}>
        {creditWorkflowColumns.map((column) => {
          const cards = visibleApplications.filter((application) => creditWorkflowColumn(application) === column.id);
          return <Paper key={column.id} variant="outlined" sx={{ width: '100%', minWidth: 0, bgcolor: uiSoft, overflow: 'hidden' }}>
            <Box sx={{ p: 1.5, borderTop: `4px solid ${column.color}`, borderBottom: `1px solid ${uiBorder}`, bgcolor: '#fff' }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                <Stack direction="row" alignItems="center" gap={1}>
                  <Box sx={{ width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: column.color, color: '#fff', fontWeight: 900, fontSize: 12 }}>{column.step}</Box>
                  <Box>
                    <Typography fontWeight={900} fontSize={14}>{column.title}</Typography>
                    <Typography color="text.secondary" fontSize={11}>{column.description}</Typography>
                  </Box>
                </Stack>
                <Chip size="small" label={cards.length} sx={{ bgcolor: uiTint, color: uiPrimaryDark }} />
              </Stack>
            </Box>
            <Stack spacing={1} sx={{ p: 1, maxHeight: { xs: 'none', sm: 440 }, minHeight: { xs: 'auto', sm: 145 }, overflowY: 'auto' }}>
              {cards.map((application) => {
                const stageDate = new Date(creditWorkflowStageDate(application, column.id));
                const days = Math.max(0, Math.floor((Date.now() - stageDate.getTime()) / 86400000));
                const pending = application.documentationCompleted ? 0 : 1;
                return <Card key={application.id} variant="outlined" sx={{ borderColor: pending ? '#f5c26b' : uiBorder, boxShadow: uiCardShadow }}>
                  <CardContent sx={{ p: '12px !important' }}>
                    <Stack spacing={1}>
                      <Stack direction="row" justifyContent="space-between" gap={1}>
                        <Typography fontSize={11} fontWeight={900} color="primary.main">{application.number}</Typography>
                        <Chip size="small" variant="outlined" label={`${days} d`} sx={{ height: 21, fontSize: 10 }} />
                      </Stack>
                      <Box>
                        <Typography fontWeight={900} fontSize={13.5} sx={{ overflowWrap: 'anywhere' }}>{application.customerName}</Typography>
                        <Typography color="text.secondary" fontSize={11.5} sx={{ mt: .25 }}>{application.productName}</Typography>
                      </Box>
                      <Stack direction="row" gap={.5} flexWrap="wrap" useFlexGap>
                        <CreditStatusChip application={application} flash={flashingStatuses.has(application.id)} />
                        {pending > 0 && <Chip size="small" color="warning" variant="outlined" label="Documentación por confirmar" />}
                        {column.id === 'welcome' && application.welcomeCompleted && <Chip size="small" color="success" label="Finalizado" />}
                      </Stack>
                      <Button size="small" variant="outlined" onClick={() => navigate(`/solicitudes-credito?solicitud=${application.id}&tab=proceso`)}>Gestionar proceso</Button>
                    </Stack>
                  </CardContent>
                </Card>;
              })}
              {!cards.length && <Typography color="text.secondary" fontSize={12} textAlign="center" sx={{ py: 3 }}>Sin solicitudes</Typography>}
            </Stack>
          </Paper>;
        })}
    </Box>
  </Stack>;
}

function canEditCreditApplication(application: CreditApplication, canManagePostApproval: boolean) {
  return application.status !== 4 && (canManagePostApproval || ![5, 6, 7].includes(application.status));
}

async function saveCreditApplication(payload: typeof emptyCreditApplication, applicationId?: string) {
    const duplicatePhones = findDuplicateCreditPhones(payload);
    if (duplicatePhones.length) throw new Error(duplicateCreditPhoneMessage(duplicatePhones));
    const clientReferencesComplete = [payload.reference1Name, payload.reference1Mobile, payload.reference1Relationship, payload.reference2Name, payload.reference2Mobile, payload.reference2Relationship]
      .every((value) => value.trim());
    if (!clientReferencesComplete) throw new Error('Debe completar las dos referencias personales del cliente.');
    for (const person of payload.coDebtors) {
      if (!person.name.trim() || !person.identification.trim() || !person.mobile.trim()) throw new Error('Complete nombre, identificación y celular de cada codeudor.');
      if (![person.reference1Name, person.reference1Mobile, person.reference1Relationship, person.reference2Name, person.reference2Mobile, person.reference2Relationship].every((value) => value?.trim())) throw new Error(`Complete las dos referencias de ${person.name}.`);
    }
    const body = {
      ...payload,
      quoteId: payload.quoteId || null,
      dealId: payload.dealId || null,
      requirementProfileId: null,
      identificationType: Number(payload.identificationType),
      birthDate: payload.birthDate ? new Date(payload.birthDate).toISOString() : null,
      firstDueDate: payload.firstDueDate ? `${payload.firstDueDate}T00:00:00` : null,
      coDebtors: payload.coDebtors.map((person) => ({ ...person, id: person.id || null })),
      monthlyIncome: Number(payload.monthlyIncome),
      downPayment: Number(payload.downPayment),
      termMonths: Number(payload.termMonths),
      motorcycleValue: Number(payload.motorcycleValue),
      coDebtorName: payload.coDebtorName || null,
      coDebtorIdentification: payload.coDebtorIdentification || null,
      coDebtorMobile: payload.coDebtorMobile || null,
      coDebtorRelationship: payload.coDebtorRelationship || null,
      coDebtorMonthlyIncome: Number(payload.coDebtorMonthlyIncome) > 0 ? Number(payload.coDebtorMonthlyIncome) : null,
      reference1Name: payload.reference1Name || null,
      reference1Mobile: payload.reference1Mobile || null,
      reference1Relationship: payload.reference1Relationship || null,
      reference2Name: payload.reference2Name || null,
      reference2Mobile: payload.reference2Mobile || null,
      reference2Relationship: payload.reference2Relationship || null,
      coDebtorReference1Name: payload.coDebtorReference1Name || null,
      coDebtorReference1Mobile: payload.coDebtorReference1Mobile || null,
      coDebtorReference1Relationship: payload.coDebtorReference1Relationship || null,
      coDebtorReference2Name: payload.coDebtorReference2Name || null,
      coDebtorReference2Mobile: payload.coDebtorReference2Mobile || null,
      coDebtorReference2Relationship: payload.coDebtorReference2Relationship || null,
      status: Number(payload.status),
      notes: payload.notes || null
    };
    const { data } = applicationId
      ? await api.put<CreditApplication>(`/api/credit-applications/${applicationId}`, body)
      : await api.post<CreditApplication>('/api/credit-applications', body);
    return data;
}

const creditApplicationsPath = '/solicitudes-credito';

function CreditApplicationDraftRoute() {
  const { applicationId } = useParams();
  const [searchParams] = useSearchParams();
  return <CreditApplicationDraftResource key={`${applicationId ?? 'new'}:${searchParams.toString()}`} applicationId={applicationId}
    startingQuoteId={searchParams.get('cotizacion')} returnToManagement={searchParams.get('volver') === 'gestion'} />;
}

function CreditApplicationDraftResource({ applicationId, startingQuoteId, returnToManagement }: {
  applicationId?: string; startingQuoteId: string | null; returnToManagement: boolean;
}) {
  const navigate = useNavigate();
  const canManagePostApproval = useCanManage();
  const application = useResource<CreditApplication>(applicationId ? `/api/credit-applications/${encodeURIComponent(applicationId)}` : '');
  const customers = useResource<Customer[]>('/api/customers');
  const products = useResource<Product[]>('/api/products');
  const categories = useResource<ProductCategory[]>('/api/product-categories');
  const quotes = useResource<Quote[]>('/api/quotes');
  const resources = applicationId ? [customers, products, categories, quotes, application] : [customers, products, categories, quotes];
  const loadError = resources.find((resource) => resource.error)?.error;
  const title = applicationId ? 'Editar solicitud de crédito' : 'Nueva solicitud de crédito';
  const backTo = applicationId && returnToManagement ? `${creditApplicationsPath}?solicitud=${encodeURIComponent(applicationId)}&tab=acciones` : creditApplicationsPath;
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const unavailable = application.data && !canEditCreditApplication(application.data, canManagePostApproval);
  const missingQuote = !applicationId && startingQuoteId && quotes.data && !quotes.data.some((quote) => quote.id === startingQuoteId);
  if (loadError || unavailable || missingQuote || resources.some((resource) => resource.loading || !resource.data)) return <Stack spacing={2}>
    <Header title={title} secondaryAction={{ label: 'Volver a solicitudes', onClick: () => navigate(backTo, { replace: true }) }} />
    {loadError ? <Alert severity="error" action={<Button color="inherit" onClick={() => resources.forEach((resource) => void resource.reload())}>Reintentar</Button>}>
      No se pudo preparar la solicitud. {loadError}
    </Alert> : unavailable ? <Alert severity="warning">Esta solicitud no se puede editar en su estado actual.</Alert>
      : missingQuote ? <Alert severity="warning">La cotización solicitada no está disponible. Vuelve a solicitudes para empezar una nueva.</Alert>
      : <LinearProgress aria-label="Cargando datos de la solicitud" />}
  </Stack>;

  return <CreditApplicationEditor item={application.data} startingQuoteId={startingQuoteId} backTo={backTo}
    customers={customers.data ?? []} products={products.data ?? []} productCategories={categories.data ?? []} quotes={quotes.data ?? []}
    onSave={(payload) => saveCreditApplication(payload, applicationId)} onSaved={(saved) => navigate(
      applicationId ? backTo : `${creditApplicationsPath}?solicitud=${encodeURIComponent(saved.id)}&tab=pendiente`,
      { replace: true, state: { creditNotice: applicationId ? 'Solicitud actualizada.' : 'Solicitud de crédito creada.' } }
    )} />;
}

function CreditApplicationsPage() {
  const canManageCredit = useCanManageCredit();
  const canManagePostApproval = useCanManage();
  const roles = useAuthStore((state) => state.user?.roles ?? []);
  const canValidateInitial = roles.includes('Vendedor') && !canManageCredit;
  const navigate = useNavigate();
  const location = useLocation();
  const { data: rows = [], loading, error, reload, setData } = useResource<CreditApplication[]>('/api/credit-applications', []);
  const flashingStatuses = useRecentlyChangedCreditStatuses(rows, loading);
  useLiveCreditApplications(setData);
  const [analysis, setAnalysis] = useState<CustomerAiAnalysis>();
  const [analysisPhone, setAnalysisPhone] = useState<string>();
  const [notice, setNotice] = useState<Notice>();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedId = searchParams.get('solicitud');
  const requestedQuoteId = searchParams.get('cotizacion');
  const managementApplication = rows.find((application) => application.id === requestedId);
  const incomingNotice = (location.state as { creditNotice?: string } | null)?.creditNotice;
  useEffect(() => {
    if (incomingNotice) {
      setNotice({ type: 'success', text: incomingNotice });
      navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
    }
  }, [incomingNotice, navigate, location.pathname, location.search]);
  useEffect(() => { window.scrollTo(0, 0); }, [requestedId]);

  const closeManagement = () => navigate(creditApplicationsPath, { replace: true });
  const editApplication = (application: CreditApplication, fromManagement = false) => navigate(
    `${creditApplicationsPath}/${encodeURIComponent(application.id)}/editar${fromManagement ? '?volver=gestion' : ''}`
  );

  const changeStatus = async (application: CreditApplication, status: number) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/status`, { status });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: `Solicitud marcada como ${creditStatus(status)}.` });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const returnForCorrection = async (application: CreditApplication, reason: string) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/return-for-correction`, { reason });
      setData((current) => (current ?? []).map((item) => item.id === data.id ? data : item));
      setNotice({ type: 'success', text: 'Solicitud devuelta al vendedor con el motivo registrado.' });
      return true;
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
      return false;
    }
  };

  const decide = async (application: CreditApplication, status: number, notes?: string, study?: Partial<CreditApplication> & { result?: string }) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/decision`, {
        status,
        notes: notes ?? null,
        result: study?.result ?? null,
        approvedAmount: study?.analystApprovedAmount ?? null,
        approvedDownPayment: study?.approvedDownPayment ?? null,
        approvedTermMonths: study?.approvedTermMonths ?? null,
        approvedMonthlyPayment: study?.approvedMonthlyPayment ?? null,
        requiresCoDebtor: study?.requiresCoDebtorForApproval ?? false,
        finalConditions: study?.finalConditions ?? null
      });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: `Solicitud marcada como ${creditStatus(status)}.` });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const saveStep0 = async (application: CreditApplication, patch?: Partial<CreditApplication>) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/study/step0`, {
        runtChecked: patch?.runtChecked ?? application.runtChecked,
        simitChecked: patch?.simitChecked ?? application.simitChecked,
        identityValidated: patch?.identityValidated ?? application.identityValidated,
        notes: patch?.step0Notes ?? application.step0Notes ?? null
      });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: 'Validacion inicial actualizada.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const saveRecalculation = async (application: CreditApplication, patch: Partial<CreditApplication>) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/study/recalculation`, {
        approvedAmount: patch.analystApprovedAmount ?? application.analystApprovedAmount ?? application.motorcycleValue,
        approvedDownPayment: patch.approvedDownPayment ?? application.approvedDownPayment ?? application.downPayment,
        approvedTermMonths: patch.approvedTermMonths ?? application.approvedTermMonths ?? application.termMonths,
        approvedMonthlyPayment: patch.approvedMonthlyPayment ?? application.approvedMonthlyPayment ?? 0,
        notes: patch.decisionNotes ?? application.decisionNotes ?? null
      });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: 'Recalculo del analista guardado.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const updateDocument = async (application: CreditApplication, document: CreditDocument, status: number, patch?: Partial<Pick<CreditDocument, 'expiresAt' | 'notes' | 'rejectionReason'>>) => {
    try {
      const { data } = await api.put<CreditApplication>(`/api/credit-applications/${application.id}/documents/${document.id}`, {
        type: document.type,
        name: document.name,
        status,
        receivedAt: status === 2 || status === 3 ? new Date().toISOString() : document.receivedAt ?? null,
        expiresAt: null,
        notes: patch?.notes ?? document.notes ?? null,
        rejectionReason: patch?.rejectionReason ?? document.rejectionReason ?? null
      });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: `${document.name} actualizado.` });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const uploadDocument = async (application: CreditApplication, document: CreditDocument, file: File) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/documents/${document.id}/file`, formData);
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: `${document.name} cargado correctamente.` });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const downloadDocument = async (application: CreditApplication, document: CreditDocument) => {
    try {
      const response = await api.get<Blob>(`/api/credit-applications/${application.id}/documents/${document.id}/file`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = document.fileName || document.name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const saveCreditBureau = async (application: CreditApplication, patch: Partial<CreditApplication>) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/study/credit-bureau`, {
        clientChecked: patch.creditBureauClientChecked ?? application.creditBureauClientChecked,
        clientScore: patch.creditBureauClientScore ?? null,
        coDebtorChecked: patch.creditBureauCoDebtorChecked ?? application.creditBureauCoDebtorChecked,
        coDebtorScore: patch.creditBureauCoDebtorScore ?? null,
        notes: patch.creditBureauNotes ?? null
      });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: 'Validacion de Datacredito actualizada.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
      throw err;
    }
  };

  const saveWorkflowMilestone = async (application: CreditApplication, milestone: 'signatures' | 'final-review' | 'welcome' | "documentation", completed: boolean, notes?: string) => {
    try {
      const { data } = await api.post<CreditApplication>(`/api/credit-applications/${application.id}/workflow/${milestone}`, { completed, notes: notes || null });
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: 'Etapa del proceso actualizada.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
      throw err;
    }
  };

  const deleteDocument = async (application: CreditApplication, document: CreditDocument) => {
    if (!window.confirm(`¿Eliminar el archivo ${document.fileName || document.name}? El documento volvera a estado Pendiente.`)) return;
    try {
      const { data } = await api.delete<CreditApplication>(`/api/credit-applications/${application.id}/documents/${document.id}/file`);
      setData(rows.map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: `${document.name} eliminado correctamente.` });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const downloadTemplate = async (application: CreditApplication, template: CreditTemplate) => {
    try {
      const response = await api.get<Blob>(`/api/credit-applications/${application.id}/pdf/${template.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = `${application.number}-${template.id}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const analyzeCustomer = async (customerId: string, phone?: string) => {
    try {
      const { data } = await api.get<CustomerAiAnalysis>(`/api/customers/${customerId}/ai-analysis`);
      setAnalysis(data);
      setAnalysisPhone(phone);
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  if (requestedQuoteId && !requestedId) return <Navigate replace to={`${creditApplicationsPath}/nueva?cotizacion=${encodeURIComponent(requestedQuoteId)}`} />;

  if (requestedId) return <Stack spacing={2}>
    <Box><Button startIcon={<ArrowBack />} onClick={closeManagement}>Volver a solicitudes</Button></Box>
    {!managementApplication && <>
      <Header title="Gestionar solicitud" />
      <StatusBar loading={loading} error={error} />
      {!loading && !error && <Alert severity="warning">La solicitud ya no está disponible o no tienes acceso a ella.</Alert>}
    </>}
    {managementApplication && <CreditApplicationManagementPage
      key={managementApplication.id}
      application={managementApplication}
      initialTab={searchParams.get('tab') === 'proceso' ? 4 : searchParams.get('tab') === 'acciones' ? 3 : searchParams.get('tab') === 'estudio' ? 1 : searchParams.get('tab') === 'pendiente' && canManageCredit && managementApplication.documentationCompleted ? managementApplication.status >= 5 ? 4 : 1 : 0}
      showWorkflow={canManageCredit}
      canValidateInitial={canValidateInitial}
      canManagePostApproval={canManagePostApproval}
      onUpdateDocument={updateDocument}
      onUploadDocument={uploadDocument}
      onDownloadDocument={downloadDocument}
      onDeleteDocument={deleteDocument}
      onStep0={saveStep0}
      onCreditBureau={saveCreditBureau}
      onWorkflowMilestone={saveWorkflowMilestone}
      onRecalculate={saveRecalculation}
      onDecision={decide}
      onDownloadTemplate={downloadTemplate}
      onAnalyze={(application) => analyzeCustomer(application.customerId, application.mobile)}
      onEdit={(application) => editApplication(application, true)}
      onChangeStatus={(application, status) => changeStatus(application, status)}
      onReturnForCorrection={returnForCorrection}
    />}
    <AiAnalysisDialog analysis={analysis} phone={analysisPhone} onClose={() => { setAnalysis(undefined); setAnalysisPhone(undefined); }} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;

  return <Stack spacing={3}>
    <Header title="Solicitudes de crédito" action="Nueva solicitud" onAction={() => navigate(`${creditApplicationsPath}/nueva`)} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <CompactRecordsTable label="Solicitudes de crédito" searchLabel="Buscar solicitud" placeholder="Solicitud, cliente, cédula, teléfono o producto"
      headers={[['Acciones', 165], ['Solicitud', 190], ['Estado', 165], ['Cliente', 250], ['Vendedor', 190], ['Punto de venta', 180], ['Identificación', 145], ['Teléfono', 140], ['Producto', 260], ['Valor', 150, 'right'], ['Cuota inicial', 150, 'right'], ['Referencias', 100], ['Pendientes', 420]]}
      empty="No hay solicitudes de credito"
      rows={rows.map((r) => ({ id: r.id,
        searchText: [r.number, r.customerName, r.identificationNumber, r.mobile, r.productName, creditStatus(r.status), r.studyResult, r.returnReason].join(' '),
        cells: [
        <Stack direction="row" gap={.5} alignItems="center" flexWrap="nowrap">
          <Button size="small" variant="contained" onClick={() => navigate(`${creditApplicationsPath}?solicitud=${encodeURIComponent(r.id)}`)} sx={{ minHeight: 28, px: 1.25, fontSize: 11.5 }}>Gestionar</Button>
          <Actions onAi={() => analyzeCustomer(r.customerId, r.mobile)} onEdit={canEditCreditApplication(r, canManagePostApproval) ? () => editApplication(r) : undefined} />
        </Stack>,
        r.number,
        <CreditStatusChip application={r} flash={flashingStatuses.has(r.id)} />,
        r.customerName,
        r.sellerName || r.formDetails?.advisor || '—',
        r.salesPointName || r.formDetails?.salesPoint || '—',
        r.identificationNumber,
        r.mobile,
        r.productName,
        <Box sx={{ textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{money(r.motorcycleValue)}</Box>,
        <Box sx={{ textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{money(r.downPayment)}</Box>,
        `${[r.reference1Name, r.reference2Name].filter(Boolean).length} ref.`,
        <CreditApplicationPendingSummary application={r} compact />
      ] }))}
    />
    <AiAnalysisDialog analysis={analysis} phone={analysisPhone} onClose={() => { setAnalysis(undefined); setAnalysisPhone(undefined); }} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function CreditApplicationPendingSummary({ application, compact = false }: { application: CreditApplication; compact?: boolean }) {

  const pendingDocuments = application.documentationCompleted ? 0 : 1;
  const rejectedDocuments = application.documents.filter((document) => document.status === 4).length;
  const returned = isCreditReturned(application);
  const step0Ready = application.runtChecked && application.simitChecked && application.identityValidated;
  const items = [
    pendingDocuments > 0 ? `${pendingDocuments} doc. pendientes` : 'Docs ok',
    step0Ready ? 'Validacion inicial lista' : 'Validacion inicial pendiente',
    application.studyResult || (application.status === 4 ? 'En estudio' : undefined),
    application.status === 5 && 'Aprobada',
    application.status === 6 && 'Negada'
  ].filter(Boolean);

  return <Stack direction="row" gap={.5} flexWrap="wrap" useFlexGap>
    {returned && <StatusChip label="Devuelta al vendedor" tone="returned" />}
    {rejectedDocuments > 0 && <Chip size="small" color="error" variant="outlined" label={`${rejectedDocuments} documento${rejectedDocuments === 1 ? '' : 's'} por corregir`} />}
    <Chip size="small" color={application.documentationCompleted ? "success" : "warning"} label={application.documentationCompleted ? "Documentación completa" : "Documentación por confirmar"} />
    <Chip size="small" color={step0Ready ? 'success' : 'warning'} variant={step0Ready ? 'filled' : 'outlined'} label={compact ? (step0Ready ? 'Inicial ok' : 'Inicial') : (step0Ready ? 'Validacion inicial lista' : 'Validacion inicial pendiente')} />
    {application.studyResult && <Chip size="small" label={application.studyResult} variant="outlined" color={application.status === 6 ? 'error' : application.status === 5 ? 'success' : 'default'} />}
    {!application.studyResult && items.length === 0 && <Chip size="small" variant="outlined" label="Sin pendientes" />}
  </Stack>;
}

function CreditApplicationManagementPage({
  application,
  initialTab,
  showWorkflow,
  canValidateInitial,
  canManagePostApproval,
  onUpdateDocument,
  onUploadDocument,
  onDownloadDocument,
  onDeleteDocument,
  onStep0,
  onCreditBureau,
  onWorkflowMilestone,
  onRecalculate,
  onDecision,
  onDownloadTemplate,
  onAnalyze,
  onEdit,
  onChangeStatus,
  onReturnForCorrection
}: {
  application: CreditApplication;
  initialTab?: number;
  showWorkflow: boolean;
  canValidateInitial: boolean;
  canManagePostApproval: boolean;
  onUpdateDocument: (application: CreditApplication, document: CreditDocument, status: number, patch?: Partial<Pick<CreditDocument, 'expiresAt' | 'notes' | 'rejectionReason'>>) => Promise<void>;
  onUploadDocument: (application: CreditApplication, document: CreditDocument, file: File) => Promise<void>;
  onDownloadDocument: (application: CreditApplication, document: CreditDocument) => Promise<void>;
  onDeleteDocument: (application: CreditApplication, document: CreditDocument) => Promise<void>;
  onStep0: (application: CreditApplication, patch?: Partial<CreditApplication>) => Promise<void>;
  onCreditBureau: (application: CreditApplication, patch: Partial<CreditApplication>) => Promise<void>;
  onWorkflowMilestone: (application: CreditApplication, milestone: 'signatures' | 'final-review' | 'welcome' | "documentation", completed: boolean, notes?: string) => Promise<void>;
  onRecalculate: (application: CreditApplication, patch: Partial<CreditApplication>) => Promise<void>;
  onDecision: (application: CreditApplication, status: number, notes?: string, study?: Partial<CreditApplication> & { result?: string }) => Promise<void>;
  onDownloadTemplate: (application: CreditApplication, template: CreditTemplate) => Promise<void>;
  onAnalyze: (application: CreditApplication) => void;
  onEdit: (application: CreditApplication) => void;
  onChangeStatus: (application: CreditApplication, status: number) => void;
  onReturnForCorrection: (application: CreditApplication, reason: string) => Promise<boolean>;
}) {
  const [tab, setTab] = useState(initialTab ?? 0);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [returnSaving, setReturnSaving] = useState(false);
  useEffect(() => { setTab(initialTab ?? 0); }, [initialTab]);
  const readyForStudy = application.documentationCompleted && application.runtChecked && application.simitChecked &&
    application.identityValidated && application.creditBureauClientChecked &&
    (!application.coDebtorName || application.creditBureauCoDebtorChecked) &&
    !application.documents.some((document) => document.status === 4);
  const returned = isCreditReturned(application);
  const rejectedDocuments = application.documents.filter((document) => document.status === 4);
  const openReturn = () => { setReturnReason(''); setReturnOpen(true); };
  const saveReturn = async () => {
    if (!returnReason.trim()) return;
    setReturnSaving(true);
    try {
      if (await onReturnForCorrection(application, returnReason.trim())) setReturnOpen(false);
    } finally { setReturnSaving(false); }
  };

  const activeTab = !showWorkflow && tab === 4 ? 0 : tab;
  const tabLabels = showWorkflow ? ['Documentos', 'Estudio', 'Plantillas', 'Acciones', 'Proceso'] : ['Documentos', 'Estudio', 'Plantillas', 'Acciones'];
  return <>
    <Header title="Gestionar solicitud" subtitle={`${application.number} · ${application.customerName} · ${application.productName}`} />
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1} alignItems={{ xs: 'flex-start', sm: 'center' }}>
        <Typography variant="body2" color="text.secondary">Vendedor: {application.sellerName || application.formDetails?.advisor || 'Sin asignar'} · Punto de venta: {application.salesPointName || application.formDetails?.salesPoint || 'Sin asignar'}</Typography>
        <CreditStatusChip application={application} />
      </Stack>
    </Paper>
    <Paper variant="outlined" sx={{ minWidth: 0 }}>
      <Box sx={{ position: 'sticky', top: 64, zIndex: 2, bgcolor: uiSurface, borderRadius: '8px 8px 0 0', borderBottom: `1px solid ${uiBorder}` }}>
        <Tabs aria-label="Secciones de gestión de la solicitud" value={activeTab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile sx={{ px: { xs: .5, sm: 2 } }}>
          {tabLabels.map((label, index) => <Tab key={label} id={`credit-management-tab-${index}`} aria-controls="credit-management-panel" label={label} />)}
        </Tabs>
      </Box>
      <Box id="credit-management-panel" role="tabpanel" aria-labelledby={`credit-management-tab-${activeTab}`} sx={{ p: { xs: 1.5, sm: 2.5 } }}>
        {returned && <Alert severity="warning" sx={{ mb: 2, bgcolor: statusColors.returned.bg, color: statusColors.returned.fg, '& .MuiAlert-icon': { color: 'inherit' } }}>
          <Typography fontWeight={800}>Solicitud devuelta para corrección</Typography>
          <Typography>{application.returnReason}</Typography>
          {application.returnedAt && <Typography variant="caption">{application.returnedBy || 'Equipo de crédito'} · {new Date(application.returnedAt).toLocaleString()}</Typography>}
        </Alert>}
        {rejectedDocuments.length > 0 && <Alert severity="error" sx={{ mb: 2 }}>
          <Typography fontWeight={800}>Documentos por corregir</Typography>
          {rejectedDocuments.map((document) => <Typography key={document.id} variant="body2">
            {document.coDebtorId ? application.coDebtors?.find((person) => person.id === document.coDebtorId)?.name ?? 'Codeudor' : 'Cliente'} · {document.name}: {document.rejectionReason}
          </Typography>)}
        </Alert>}
        {(application.returnHistory?.length ?? 0) > 0 && <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
          <Typography fontWeight={800} fontSize={13} sx={{ mb: .75 }}>Historial de devoluciones</Typography>
          {application.returnHistory!.map((entry) => <Box key={entry.id} sx={{ py: .7, borderTop: '1px solid #e2e8f0' }}>
            <Typography variant="body2"><b>{new Date(entry.returnedAt).toLocaleString()}</b> · {entry.returnedBy}: {entry.reason}</Typography>
            <Typography variant="caption" color="text.secondary">{entry.resubmittedAt ? `Corregida y reenviada el ${new Date(entry.resubmittedAt).toLocaleString()} por ${entry.resubmittedBy || 'el vendedor'}` : 'Pendiente de corrección y reenvío'}</Typography>
          </Box>)}
        </Paper>}
        {activeTab === 0 && <Stack spacing={2}>
          <Stack direction="row" gap={.75} flexWrap="wrap" useFlexGap>
            <CreditApplicationPendingSummary application={application} />
          </Stack>
          {!showWorkflow && application.documentationCompleted && [1, 2, 3, 4].includes(application.status) &&
            <Alert severity="info">Complete RUNT, SIMIT e identidad en «Estudio». Luego el aprobador de créditos, supervisor o administrador revisará el expediente y decidirá.</Alert>}
          {showWorkflow && [2, 3, 4].includes(application.status) && <Button color="warning" variant="outlined" sx={{ alignSelf: 'flex-start' }} onClick={openReturn}>Devolver al vendedor</Button>}
          <DocumentSummary application={application} onComplete={(completed) => onWorkflowMilestone(application, "documentation", completed)} onUpdate={onUpdateDocument} onUpload={onUploadDocument} onDownload={onDownloadDocument} onDelete={onDeleteDocument} />
        </Stack>}
        {activeTab === 1 && <CreditStudySummary application={application} canManage={showWorkflow} canValidateInitial={canValidateInitial} canManagePostApproval={canManagePostApproval} onStep0={onStep0} onRecalculate={onRecalculate} onDecision={onDecision} onChangeStatus={onChangeStatus} />}
        {activeTab === 2 && <Stack spacing={2}>
          <Typography variant="subtitle2" fontWeight={900}>Descargar documentos</Typography>
          <CreditTemplateDownloads application={application} onDownload={onDownloadTemplate} />
        </Stack>}
        {activeTab === 3 && <Stack spacing={2}>
          <Typography variant="subtitle2" fontWeight={900}>Qué hacer ahora</Typography>
          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
            {application.status === 1 && <Button variant="outlined" onClick={() => onChangeStatus(application, 8)}>Cliente interesado</Button>}
            {[1, 8].includes(application.status) && <Button variant="outlined" onClick={() => onChangeStatus(application, 2)}>Solicitar documentos</Button>}
            {showWorkflow && [2, 3].includes(application.status) && <Button variant="outlined" disabled={!readyForStudy} onClick={() => onChangeStatus(application, 4)}>Enviar a estudio</Button>}
            {showWorkflow && [2, 3, 4].includes(application.status) && <Button color="warning" variant="outlined" onClick={openReturn}>Devolver al vendedor</Button>}
            {canManagePostApproval && application.status === 5 && application.finalReviewApproved && <Button variant="outlined" onClick={() => onChangeStatus(application, 7)}>Autorizar entrega</Button>}
            {![6, 7, 9].includes(application.status) && (showWorkflow || ![4, 5].includes(application.status)) && <Button color="error" variant="outlined" onClick={() => {
              if (window.confirm('¿Confirmar que el cliente desistió de esta solicitud?')) onChangeStatus(application, 9);
            }}>Registrar desistimiento</Button>}
            <Button variant="outlined" startIcon={<AutoAwesome />} onClick={() => onAnalyze(application)}>Analizar IA</Button>
            <Button variant="outlined" startIcon={<Edit />} disabled={!canEditCreditApplication(application, canManagePostApproval)} onClick={() => onEdit(application)}>Editar solicitud</Button>
          </Stack>
          <Typography variant="caption" color="text.secondary">La aprobación y la negación se registran en Estudio por un aprobador de créditos, supervisor o administrador. Los demás estados se actualizan al completar cada paso.</Typography>
          <Paper variant="outlined" sx={{ p: 1.5 }}>
            <Typography variant="subtitle2" fontWeight={900}>Resumen</Typography>
            <InfoLine label="Ingresos" value={money(application.monthlyIncome)} />
            <InfoLine label="Cuota inicial" value={money(application.downPayment)} />
            <InfoLine label="Codeudores" value={(application.coDebtors ?? []).filter((person) => person.active).map((person) => person.name).join(' · ') || 'Sin codeudor'} />
            <InfoLine label="Primer vencimiento" value={application.firstDueDate?.slice(0, 10) || 'Sin acordar'} />
            <InfoLine label="Referencias" value={[application.reference1Name, application.reference2Name].filter(Boolean).join(', ') || 'Sin referencias'} />
          </Paper>
        </Stack>
        }
        {showWorkflow && activeTab === 4 && <CreditWorkflowControls application={application} canManagePostApproval={canManagePostApproval} onCreditBureau={onCreditBureau} onMilestone={onWorkflowMilestone} />}
      </Box>
    </Paper>
    <Dialog open={returnOpen} onClose={() => !returnSaving && setReturnOpen(false)} fullWidth maxWidth="sm">
      <DialogTitle>Devolver solicitud al vendedor</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Alert severity="info">Explique concretamente qué falta o qué debe corregirse. La solicitud volverá a «Documentos pendientes» y el vendedor recibirá un aviso.</Alert>
          <TextField autoFocus required multiline minRows={4} fullWidth label="Motivo de devolución" value={returnReason} onChange={(event) => setReturnReason(event.target.value)} inputProps={{ maxLength: 1000 }} helperText={`${returnReason.length}/1000 · Ejemplo: falta la cédula del segundo codeudor o el recibo está ilegible.`} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={returnSaving} onClick={() => setReturnOpen(false)}>Cancelar</Button>
        <Button disabled={returnSaving || !returnReason.trim()} variant="contained" onClick={() => void saveReturn()}>{returnSaving ? 'Enviando...' : 'Devolver y avisar'}</Button>
      </DialogActions>
    </Dialog>
  </>;
}

type CreditWorkflowEditor = 'bureau' | 'signatures' | 'final-review' | 'welcome';

function CreditWorkflowControls({ application, canManagePostApproval, onCreditBureau, onMilestone }: {
  application: CreditApplication;
  canManagePostApproval: boolean;
  onCreditBureau: (application: CreditApplication, patch: Partial<CreditApplication>) => Promise<void>;
  onMilestone: (application: CreditApplication, milestone: 'signatures' | 'final-review' | 'welcome' | "documentation", completed: boolean, notes?: string) => Promise<void>;
}) {
  const initialReady = application.runtChecked && application.simitChecked && application.identityValidated;
  const bureauReady = application.creditBureauClientChecked && (!application.coDebtorName || application.creditBureauCoDebtorChecked);
  const documentsReady = application.documentationCompleted;
  const approved = application.status === 5 || application.status === 7;
  const [editor, setEditor] = useState<CreditWorkflowEditor>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ completed: false, clientChecked: false, clientScore: '', coDebtorChecked: false, coDebtorScore: '', notes: '' });

  const stages = [
    { number: 1, title: 'Creación de la solicitud', complete: true, detail: `Creada el ${new Date(application.createdAt).toLocaleDateString()}` },
    { number: 2, title: 'Verificación SIMIT y RUNT', complete: initialReady, detail: initialReady ? `Completada por ${application.step0User || 'el vendedor'}` : 'Pendiente del vendedor en la pestaña Estudio' },
    { number: 3, title: 'Verificación Datacrédito', complete: bureauReady, detail: bureauReady ? `Cliente${application.creditBureauClientScore != null ? `: ${application.creditBureauClientScore}` : ''}${application.coDebtorName ? ` · Codeudor${application.creditBureauCoDebtorScore != null ? `: ${application.creditBureauCoDebtorScore}` : ''}` : ''}` : 'Falta registrar la consulta', action: 'bureau' as CreditWorkflowEditor, disabled: !initialReady },
    { number: 4, title: "Ingreso de soportes", complete: documentsReady, detail: documentsReady ? "Documentación confirmada por el responsable" : "Confirme que recibió los documentos necesarios para este caso" },
    { number: 5, title: 'Aprobaciones', complete: approved, detail: application.studyResult || (application.status === 4 ? 'Credito en estudio' : application.status === 3 ? 'Listo para enviar a estudio' : 'Pendiente de estudio') },
    { number: 6, title: 'Firmas del negocio', complete: application.signaturesCompleted, detail: application.signaturesCompleted ? `Registradas por ${application.signaturesUser || 'el equipo'}` : 'Pendientes después de la aprobación', action: 'signatures' as CreditWorkflowEditor, disabled: !approved },
    { number: 7, title: 'Revision final de aprobaciones', complete: application.finalReviewApproved, detail: application.finalReviewApproved ? `Autorizada por ${application.finalReviewUser || 'el equipo'}` : 'Pendiente después de las firmas', action: 'final-review' as CreditWorkflowEditor, disabled: !application.signaturesCompleted },
    { number: 8, title: 'Bienvenida y cierre', complete: application.welcomeCompleted, detail: application.welcomeCompleted ? `Completada por ${application.welcomeUser || 'el equipo'}` : 'Pendiente después de la entrega', action: 'welcome' as CreditWorkflowEditor, disabled: application.status !== 7 || !application.finalReviewApproved }
  ];
  const completedCount = stages.filter((stage) => stage.complete).length;

  const openEditor = (kind: CreditWorkflowEditor) => {
    const completed = kind === 'signatures' ? application.signaturesCompleted : kind === 'final-review' ? application.finalReviewApproved : kind === 'welcome' ? application.welcomeCompleted : bureauReady;
    const notes = kind === 'bureau' ? application.creditBureauNotes : kind === 'signatures' ? application.signaturesNotes : kind === 'final-review' ? application.finalReviewNotes : application.welcomeNotes;
    setForm({
      completed,
      clientChecked: application.creditBureauClientChecked,
      clientScore: application.creditBureauClientScore?.toString() ?? '',
      coDebtorChecked: application.creditBureauCoDebtorChecked,
      coDebtorScore: application.creditBureauCoDebtorScore?.toString() ?? '',
      notes: notes ?? ''
    });
    setEditor(kind);
  };

  const save = async () => {
    if (!editor) return;
    setSaving(true);
    try {
      if (editor === 'bureau') {
        await onCreditBureau(application, {
          creditBureauClientChecked: form.clientChecked,
          creditBureauClientScore: form.clientScore === '' ? undefined : Number(form.clientScore),
          creditBureauCoDebtorChecked: form.coDebtorChecked,
          creditBureauCoDebtorScore: form.coDebtorScore === '' ? undefined : Number(form.coDebtorScore),
          creditBureauNotes: form.notes
        });
      } else {
        await onMilestone(application, editor, form.completed, form.notes);
      }
      setEditor(undefined);
    } catch {
      // El mensaje detallado lo presenta el controlador de la página.
    } finally {
      setSaving(false);
    }
  };

  const editorTitle = editor === 'bureau' ? 'Verificacion Datacredito'
    : editor === 'signatures' ? 'Firmas del negocio'
      : editor === 'final-review' ? 'Revision final de aprobaciones'
        : 'Bienvenida y cierre';

  return <>
    <Stack spacing={2}>
      <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2}>
          <Box>
            <Typography variant="h6" fontWeight={900}>Avance del proceso</Typography>
            <Typography color="text.secondary" fontSize={13}>{completedCount} de 8 pasos completados</Typography>
          </Box>
          <Chip color={completedCount === 8 ? 'success' : 'primary'} label={`${Math.round((completedCount / 8) * 100)}%`} />
        </Stack>
        <LinearProgress variant="determinate" value={(completedCount / 8) * 100} sx={{ mt: 1.25, height: 8, borderRadius: 4 }} />
      </Box>
      <Grid container spacing={1.25}>
        {stages.map((stage) => <Grid item xs={12} md={6} key={stage.number}>
          <Paper variant="outlined" sx={{ p: 1.5, height: '100%', borderColor: stage.complete ? '#86efac' : uiBorder, bgcolor: stage.complete ? '#f0fdf4' : '#fff' }}>
            <Stack direction="row" gap={1.25} alignItems="flex-start">
              {stage.complete
                ? <CheckCircle color="success" sx={{ mt: .1 }} />
                : <Box sx={{ width: 24, height: 24, flex: '0 0 24px', borderRadius: '50%', display: 'grid', placeItems: 'center', border: '2px solid #cbd5e1', color: '#64748b', fontWeight: 900, fontSize: 11 }}>{stage.number}</Box>}
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography fontWeight={900} fontSize={13.5}>{stage.number}. {stage.title}</Typography>
                <Typography color="text.secondary" fontSize={12} sx={{ mt: .25 }}>{stage.detail}</Typography>
              </Box>
              {stage.action && (stage.number <= 5 || canManagePostApproval) && <Button size="small" variant={stage.complete ? 'text' : 'outlined'} disabled={stage.disabled} onClick={() => openEditor(stage.action!)}>{stage.complete ? 'Editar' : 'Registrar'}</Button>}
            </Stack>
          </Paper>
        </Grid>)}
      </Grid>
      <Alert severity="info">El tablero cambia de columna automáticamente cuando se completa el siguiente paso.</Alert>
    </Stack>
    <Dialog open={!!editor} onClose={() => !saving && setEditor(undefined)} fullWidth maxWidth="sm">
      <DialogTitle>{editorTitle}</DialogTitle>
      <DialogContent dividers>
        {editor === 'bureau' ? <Stack spacing={2}>
          <Alert severity="info">Registra el resultado de la consulta. El puntaje es opcional y debe estar entre 0 y 1000.</Alert>
          <FormControlLabel control={<Checkbox checked={form.clientChecked} onChange={(event) => setForm((current) => ({ ...current, clientChecked: event.target.checked }))} />} label="Datacredito del cliente consultado" />
          <TextField type="number" label="Puntaje del cliente (opcional)" value={form.clientScore} onChange={(event) => setForm((current) => ({ ...current, clientScore: event.target.value }))} inputProps={{ min: 0, max: 1000 }} />
          {application.coDebtorName && <>
            <Divider />
            <Typography fontWeight={800}>Codeudores: {(application.coDebtors ?? []).filter((person) => person.active).map((person) => person.name).join(' · ')}</Typography>
            <FormControlLabel control={<Checkbox checked={form.coDebtorChecked} onChange={(event) => setForm((current) => ({ ...current, coDebtorChecked: event.target.checked }))} />} label="Datacrédito consultado para todos los codeudores" />
            <TextField type="number" label="Puntaje del primer codeudor (opcional)" value={form.coDebtorScore} onChange={(event) => setForm((current) => ({ ...current, coDebtorScore: event.target.value }))} inputProps={{ min: 0, max: 1000 }} />
          </>}
          <TextField multiline minRows={3} label="Observaciones" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
        </Stack> : <Stack spacing={2}>
          <Alert severity="info">Confirma esta etapa únicamente cuando se haya realizado completamente.</Alert>
          <FormControlLabel control={<Checkbox checked={form.completed} onChange={(event) => setForm((current) => ({ ...current, completed: event.target.checked }))} />} label="Etapa completada" />
          <TextField multiline minRows={4} label="Observaciones y comprobaciones realizadas" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
        </Stack>}
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={() => setEditor(undefined)}>Cancelar</Button>
        <Button disabled={saving || (editor === 'bureau' && !form.clientChecked)} variant="contained" onClick={() => void save()}>{saving ? 'Guardando...' : 'Guardar'}</Button>
      </DialogActions>
    </Dialog>
  </>;
}

function CreditStudySummary({ application, canManage, canValidateInitial, canManagePostApproval, onStep0, onRecalculate, onDecision, onChangeStatus }: {
  application: CreditApplication;
  canManage: boolean;
  canValidateInitial: boolean;
  canManagePostApproval: boolean;
  onStep0: (application: CreditApplication, patch?: Partial<CreditApplication>) => Promise<void>;
  onRecalculate: (application: CreditApplication, patch: Partial<CreditApplication>) => Promise<void>;
  onDecision: (application: CreditApplication, status: number, notes?: string, study?: Partial<CreditApplication> & { result?: string }) => Promise<void>;
  onChangeStatus: (application: CreditApplication, status: number) => void;
}) {
  const actions = [
    { status: 8, label: 'Interesado', show: application.status === 1 },
    { status: 2, label: 'Documentos', show: application.status === 1 || application.status === 8 },
    { status: 4, label: 'Enviar a estudio', show: application.status === 2 || application.status === 3 },
    { status: 7, label: 'Entregar', show: canManagePostApproval && application.status === 5 && application.finalReviewApproved },
    { status: 9, label: 'Desistir', show: ![6, 7, 9].includes(application.status) && (canManagePostApproval || application.status !== 5) }
  ].filter((x) => x.show);
  const lastDate = application.disbursedAt ?? application.approvedAt ?? application.rejectedAt ?? application.reviewStartedAt ?? application.submittedAt;
  const step0Ready = application.runtChecked && application.simitChecked && application.identityValidated;
  const bureauReady = application.creditBureauClientChecked && (!application.coDebtorName || application.creditBureauCoDebtorChecked);
  const documentsReady = application.documentationCompleted;
  const canEditStudy = canManage && (canManagePostApproval || ![5, 6, 7].includes(application.status));
  const canEditInitial = canValidateInitial && ![4, 5, 6, 7, 9].includes(application.status);
  const approvedAmount = application.analystApprovedAmount ?? application.motorcycleValue;
  const approvedDownPayment = application.approvedDownPayment ?? application.downPayment;
  const approvedTerm = application.approvedTermMonths ?? application.termMonths;
  const approvedPayment = application.approvedMonthlyPayment ?? 0;
  const [initialValidationOpen, setInitialValidationOpen] = useState(false);
  const [initialValidation, setInitialValidation] = useState({
    runtChecked: application.runtChecked,
    simitChecked: application.simitChecked,
    identityValidated: application.identityValidated,
    notes: application.step0Notes ?? ''
  });

  const requestNumber = (label: string, current: number, monetary = true) => {
    const value = window.prompt(label, monetary ? currencyInputValue(current) : String(current || ''));
    if (value === null) return undefined;
    const number = Number(value.replace(/\D/g, ''));
    return Number.isFinite(number) ? number : undefined;
  };

  const openInitialValidation = () => {
    setInitialValidation({
      runtChecked: application.runtChecked,
      simitChecked: application.simitChecked,
      identityValidated: application.identityValidated,
      notes: application.step0Notes ?? ''
    });
    setInitialValidationOpen(true);
  };

  const saveInitialValidation = () => {
    onStep0(application, {
      runtChecked: initialValidation.runtChecked,
      simitChecked: initialValidation.simitChecked,
      identityValidated: initialValidation.identityValidated,
      step0Notes: initialValidation.notes
    });
    setInitialValidationOpen(false);
  };

  const recalculate = () => {
    const amount = requestNumber('Valor aprobado por analista', approvedAmount);
    if (amount === undefined) return;
    const downPayment = requestNumber('Cuota inicial aprobada', approvedDownPayment);
    if (downPayment === undefined) return;
    const term = requestNumber('Plazo aprobado en meses', approvedTerm, false);
    if (term === undefined) return;
    const payment = requestNumber('Cuota mensual aprobada', approvedPayment);
    if (payment === undefined) return;
    const notes = window.prompt('Observaciones del recalculo', application.decisionNotes ?? '');
    if (notes === null) return;
    onRecalculate(application, { analystApprovedAmount: amount, approvedDownPayment: downPayment, approvedTermMonths: term, approvedMonthlyPayment: payment, decisionNotes: notes });
  };

  const approve = (requiresCoDebtor: boolean, withAdjustment: boolean) => {
    const finalConditions = window.prompt('Condiciones finales para la carta', application.finalConditions ?? '');
    if (finalConditions === null) return;
    const result = withAdjustment ? 'Aprobado con ajuste' : 'Aprobado';
    onDecision(application, 5, finalConditions, {
      result,
      analystApprovedAmount: approvedAmount,
      approvedDownPayment,
      approvedTermMonths: approvedTerm,
      approvedMonthlyPayment: approvedPayment,
      requiresCoDebtorForApproval: requiresCoDebtor,
      finalConditions
    });
  };

  const reject = () => {
    const reason = window.prompt('Motivo de negacion del credito', application.decisionNotes ?? '');
    if (!reason?.trim()) return;
    onDecision(application, 6, reason.trim(), { result: 'Negado', finalConditions: reason.trim() });
  };

  return <>
  <Stack spacing={.75} sx={{ minWidth: 0 }}>
    {canManage && application.status === 3 && <Alert severity="info" sx={{ py: 0 }}>
      La documentación está lista. Pulse «Enviar a estudio»; después aparecerán las opciones para aprobar o negar el crédito.
    </Alert>}
    <Stack direction="row" gap={.5} flexWrap="wrap">
      <Chip size="small" label={step0Ready ? 'Validacion inicial lista' : 'Validacion inicial pendiente'} color={step0Ready ? 'success' : 'warning'} variant={step0Ready ? 'filled' : 'outlined'} />
      {application.studyResult && <Chip size="small" label={application.studyResult} color={application.status === 6 ? 'error' : application.status === 5 ? 'success' : 'default'} variant="outlined" />}
    </Stack>
    <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.25 }}>
      {lastDate ? `${application.decisionUser ?? 'Sistema'} - ${new Date(lastDate).toLocaleDateString()}` : 'Sin decision registrada'}
    </Typography>
    <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.25 }}>
      Aprobado: {money(approvedAmount)} · Inicial: {money(approvedDownPayment)} · {approvedTerm} meses
    </Typography>
    {approvedPayment > 0 && <Typography variant="caption" color="text.secondary">Cuota analista: {money(approvedPayment)}</Typography>}
    {application.decisionNotes && <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.25 }}>{application.decisionNotes}</Typography>}
    {canEditInitial && <Alert severity="info">Como vendedor, complete aquí RUNT, SIMIT e identidad antes de enviar la solicitud a estudio.</Alert>}
    {canEditInitial && <Stack direction="row" gap={.5} flexWrap="wrap">
      <Button size="small" variant="outlined" onClick={() => void openExternalLookup(runtUrl, application.identificationNumber)}>RUNT</Button>
      <Button size="small" variant="outlined" onClick={() => void openExternalLookup(simitUrl, application.identificationNumber)}>SIMIT</Button>
      <Button size="small" variant="outlined" onClick={openInitialValidation}>Validacion inicial</Button>
    </Stack>}
    {canEditStudy ? <Stack direction="row" gap={.5} flexWrap="wrap">
      <Button size="small" variant="outlined" onClick={recalculate}>Recalcular</Button>
    </Stack> : !canManage && !canEditInitial ? <Alert severity="info">El estudio y la decisión corresponden al aprobador de créditos, supervisor o administrador.</Alert> : null}
    {canEditStudy && <Stack direction="row" gap={.5} flexWrap="wrap">
      {actions.length ? actions.map((action) => <Button key={action.status} size="small" variant="outlined" disabled={action.status === 4 && !(step0Ready && bureauReady && documentsReady)} onClick={() => onChangeStatus(application, action.status)}>{action.label}</Button>) : <Chip size="small" label="Sin acciones" variant="outlined" />}
      {application.status === 4 && <>
        <Button size="small" variant="contained" onClick={() => approve(false, false)}>Aprobar</Button>
        <Button size="small" variant="outlined" onClick={() => approve(false, true)}>Con ajuste</Button>
        <Button size="small" variant="outlined" onClick={() => approve(true, false)}>Con codeudor</Button>
        <Button size="small" color="error" variant="outlined" onClick={reject}>Negar</Button>
      </>}
    </Stack>}
  </Stack>
  <Dialog open={initialValidationOpen} onClose={() => setInitialValidationOpen(false)} fullWidth maxWidth="sm">
    <DialogTitle>Validacion inicial</DialogTitle>
    <DialogContent dividers>
      <Stack spacing={2}>
        <Alert severity="info">Confirma las consultas basicas antes de avanzar el credito a estudio.</Alert>
        <FormControlLabel
          control={<Checkbox checked={initialValidation.runtChecked} onChange={(e) => setInitialValidation((current) => ({ ...current, runtChecked: e.target.checked }))} />}
          label="RUNT consultado"
        />
        <FormControlLabel
          control={<Checkbox checked={initialValidation.simitChecked} onChange={(e) => setInitialValidation((current) => ({ ...current, simitChecked: e.target.checked }))} />}
          label="SIMIT consultado"
        />
        <FormControlLabel
          control={<Checkbox checked={initialValidation.identityValidated} onChange={(e) => setInitialValidation((current) => ({ ...current, identityValidated: e.target.checked }))} />}
          label="Identidad validada"
        />
        <TextField
          label="Observaciones"
          value={initialValidation.notes}
          onChange={(e) => setInitialValidation((current) => ({ ...current, notes: e.target.value }))}
          placeholder="Ej: RUNT y SIMIT consultados sin novedades. Identidad validada con cedula del cliente."
          multiline
          minRows={3}
          fullWidth
        />
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button onClick={() => setInitialValidationOpen(false)}>Cancelar</Button>
      <Button variant="contained" onClick={saveInitialValidation}>Guardar validacion</Button>
    </DialogActions>
  </Dialog>
  </>;
}

function CollectionOrdersPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<CollectionOrder[]>('/api/collection-orders', []);
  const { data: applications = [], loading: applicationsLoading, error: applicationsError } = useResource<CreditApplication[]>('/api/credit-applications', []);
  const [form, setForm] = useRecordForm<CollectionOrder>('orden', rows);
  const [notice, setNotice] = useState<Notice>();
  const eligibleApplications = applications.filter((x) => ![6, 9].includes(x.status) || x.id === form.item?.creditApplicationId);

  const save = async (payload: typeof emptyCollectionOrder) => {
    const body = {
      creditApplicationId: payload.creditApplicationId,
      dueDate: new Date(`${payload.dueDate}T00:00:00`).toISOString(),
      vehicleAmount: Number(payload.vehicleAmount),
      documentsAmount: Number(payload.documentsAmount),
      advanceAmount: Number(payload.advanceAmount),
      paidAmount: Number(payload.paidAmount),
      status: Number(payload.status),
      notes: payload.notes || null
    };
    const { data } = form.item
      ? await api.put<CollectionOrder>(`/api/collection-orders/${form.item.id}`, body)
      : await api.post<CollectionOrder>('/api/collection-orders', body);
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    setNotice({ type: 'success', text: form.item ? 'Orden actualizada.' : 'Orden de recaudo emitida.' });
  };

  if (form.open) {
    const close = () => setForm({ open: false });
    const pending = applicationsLoading || (!!form.requestedId && !form.item && loading);
    const formError = applicationsError || (form.requestedId && !form.item ? error : undefined);
    if (pending || formError || (form.requestedId && !form.item)) return <RecordFormUnavailable
      title={form.requestedId ? 'Editar orden de recaudo' : 'Nueva orden de recaudo'} loading={pending} error={formError} onBack={close} />;
    return <CollectionOrderDialog form={form} applications={eligibleApplications} onClose={close} onSave={save} />;
  }

  return <Stack spacing={3}>
    <Header title="Órdenes de recaudo" action="Nueva orden" onAction={() => setForm({ open: true })} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <EntityTable
      headers={['Numero', 'Cliente', 'Solicitud', 'Conceptos', 'Total', 'Pagado', 'Saldo', 'Vence', 'Estado', 'Acciones']}
      empty="No hay ordenes de recaudo"
      rows={rows.map((r) => [
        r.number,
        r.customerName,
        r.creditApplicationNumber,
        <Stack spacing={.25}>
          <Typography variant="body2">Vehiculo: {money(r.vehicleAmount)}</Typography>
          <Typography variant="body2">Documentos: {money(r.documentsAmount)}</Typography>
          <Typography variant="body2">Anticipo: {money(r.advanceAmount)}</Typography>
        </Stack>,
        money(r.total),
        money(r.paidAmount),
        money(r.balance),
        new Date(r.dueDate).toLocaleDateString(),
        <StatusChip label={collectionOrderStatus(r.status)} tone={collectionOrderTone(r.status)} />,
        <Actions onEdit={() => setForm({ open: true, item: r })} />
      ])}
    />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function CollectionOrderDialog({ form, applications, onClose, onSave }: DialogProps<CollectionOrder, typeof emptyCollectionOrder> & { applications: CreditApplication[] }) {
  const initial = form.item ? {
    creditApplicationId: form.item.creditApplicationId,
    dueDate: form.item.dueDate.slice(0, 10),
    vehicleAmount: form.item.vehicleAmount,
    documentsAmount: form.item.documentsAmount,
    advanceAmount: form.item.advanceAmount,
    paidAmount: form.item.paidAmount,
    status: form.item.status,
    notes: form.item.notes ?? ''
  } : { ...emptyCollectionOrder, creditApplicationId: applications[0]?.id ?? '' };

  return <RecordFormPage title={form.item ? 'Editar orden de recaudo' : 'Nueva orden de recaudo'} open={form.open} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'order-link', label: 'Solicitud' }, { id: 'order-amounts', label: 'Valores' }, { id: 'order-notes', label: 'Observaciones' }]}>
    {(v, set) => {
      const application = applications.find((x) => x.id === v.creditApplicationId);
      const total = Number(v.vehicleAmount) + Number(v.documentsAmount) + Number(v.advanceAmount);
      return <Stack spacing={2}>
        <RecordFormSection id="order-link" title="Solicitud y vencimiento">
        <FieldGrid>
          <TextField required select label="Solicitud" value={v.creditApplicationId} onChange={(e) => {
            const selected = applications.find((x) => x.id === e.target.value);
            set({
              creditApplicationId: e.target.value,
              vehicleAmount: selected?.analystApprovedAmount ?? selected?.motorcycleValue ?? v.vehicleAmount,
              advanceAmount: selected?.approvedDownPayment ?? selected?.downPayment ?? v.advanceAmount
            });
          }}>
            {applications.map((x) => <MenuItem key={x.id} value={x.id}>{x.number} - {x.customerName}</MenuItem>)}
          </TextField>
          <TextField required label="Fecha vencimiento" type="date" value={v.dueDate} onChange={(e) => set({ dueDate: e.target.value })} InputLabelProps={{ shrink: true }} />
        </FieldGrid>
        {application && <Alert severity="info">Solicitud {application.number}: {application.customerName} · {creditStatus(application.status)}</Alert>}
        </RecordFormSection>
        <RecordFormSection id="order-amounts" title="Valores y estado del recaudo">
        <FieldGrid columns={3}>
          <CurrencyField label="Vehiculo" value={v.vehicleAmount} onChange={amount => set({ vehicleAmount: amount })} />
          <CurrencyField label="Documentos" value={v.documentsAmount} onChange={amount => set({ documentsAmount: amount })} />
          <CurrencyField label="Anticipo" value={v.advanceAmount} onChange={amount => set({ advanceAmount: amount })} />
        </FieldGrid>
        <FieldGrid columns={3}>
          <TextField label="Total" value={money(total)} InputProps={{ readOnly: true }} />
          <CurrencyField label="Valor pagado" value={v.paidAmount} onChange={amount => set({ paidAmount: amount })} />
          <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((x) => <MenuItem key={x} value={x}>{collectionOrderStatus(x)}</MenuItem>)}
          </TextField>
        </FieldGrid>
        </RecordFormSection>
        <RecordFormSection id="order-notes" title="Observaciones">
        <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={2} />
        </RecordFormSection>
      </Stack>;
    }}
  </RecordFormPage>;
}

function ProceduresPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<Procedure[]>('/api/procedures', []);
  const { data: applications = [], loading: applicationsLoading, error: applicationsError } = useResource<CreditApplication[]>('/api/credit-applications', []);
  const { data: salesPoints = [], loading: pointsLoading, error: pointsError } = useResource<SalesPoint[]>('/api/sales-points', []);
  const [form, setForm] = useRecordForm<Procedure>('tramite', rows);
  const [notice, setNotice] = useState<Notice>();
  const eligibleApplications = applications.filter((x) => ![6, 9].includes(x.status) || x.id === form.item?.creditApplicationId);

  const save = async (payload: typeof emptyProcedure) => {
    const body = {
      creditApplicationId: payload.creditApplicationId,
      salesPointId: payload.salesPointId || null,
      type: Number(payload.type),
      status: Number(payload.status),
      startDate: new Date(`${payload.startDate}T00:00:00`).toISOString(),
      estimatedDate: payload.estimatedDate ? new Date(`${payload.estimatedDate}T00:00:00`).toISOString() : null,
      completedAt: payload.completedAt ? new Date(`${payload.completedAt}T00:00:00`).toISOString() : null,
      responsible: payload.responsible || null,
      thirdParty: payload.thirdParty || null,
      notifyCustomer: !!payload.notifyCustomer,
      customerNotifiedAt: payload.customerNotifiedAt ? new Date(`${payload.customerNotifiedAt}T00:00:00`).toISOString() : null,
      notes: payload.notes || null
    };
    const { data } = form.item
      ? await api.put<Procedure>(`/api/procedures/${form.item.id}`, body)
      : await api.post<Procedure>('/api/procedures', body);
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    setNotice({ type: 'success', text: form.item ? 'Trámite actualizado.' : 'Trámite creado.' });
  };

  const notify = (row: Procedure) => {
    window.open(whatsappUrl(row.customerMobile, row.whatsappMessage), '_blank', 'noopener,noreferrer');
  };

  if (form.open) {
    const close = () => setForm({ open: false });
    const pending = applicationsLoading || pointsLoading || (!!form.requestedId && !form.item && loading);
    const formError = applicationsError || pointsError || (form.requestedId && !form.item ? error : undefined);
    if (pending || formError || (form.requestedId && !form.item)) return <RecordFormUnavailable
      title={form.requestedId ? 'Editar trámite' : 'Nuevo trámite'} loading={pending} error={formError} onBack={close} />;
    return <ProcedureDialog form={form} applications={eligibleApplications}
      salesPoints={salesPoints.filter((x) => x.active || x.id === form.item?.salesPointId)} onClose={close} onSave={save} />;
  }

  return <Stack spacing={3}>
    <Header title="Trámites" action="Nuevo trámite" onAction={() => setForm({ open: true })} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <EntityTable
      headers={['Numero', 'Cliente', 'Solicitud', 'Tipo', 'Sede', 'Fechas', 'Responsable', 'Estado', 'Notificacion', 'Acciones']}
      empty="No hay tramites registrados"
      rows={rows.map((r) => [
        r.number,
        <Row primary={r.customerName} secondary={r.productName} />,
        r.creditApplicationNumber,
        procedureType(r.type),
        r.salesPointName ?? '-',
        <Stack spacing={.25}>
          <Typography variant="body2">Inicio: {new Date(r.startDate).toLocaleDateString()}</Typography>
          <Typography variant="body2" color={r.isOverdue ? 'error' : 'text.secondary'}>Estimada: {new Date(r.estimatedDate).toLocaleDateString()}</Typography>
        </Stack>,
        <Row primary={r.responsible ?? 'Sin responsable'} secondary={r.thirdParty ?? 'Sin tercero'} />,
        <StatusChip label={procedureStatus(r.status)} tone={procedureTone(r.status)} />,
        r.notifyCustomer ? <Button size="small" startIcon={<WhatsApp />} onClick={() => notify(r)}>WhatsApp</Button> : 'No notificar',
        <Actions onEdit={() => setForm({ open: true, item: r })} />
      ])}
    />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function ProcedureDialog({ form, applications, salesPoints, onClose, onSave }: DialogProps<Procedure, typeof emptyProcedure> & { applications: CreditApplication[]; salesPoints: SalesPoint[] }) {
  const initial = form.item ? {
    creditApplicationId: form.item.creditApplicationId,
    salesPointId: form.item.salesPointId ?? '',
    type: form.item.type,
    status: form.item.status,
    startDate: form.item.startDate.slice(0, 10),
    estimatedDate: form.item.estimatedDate.slice(0, 10),
    completedAt: form.item.completedAt?.slice(0, 10) ?? '',
    responsible: form.item.responsible ?? '',
    thirdParty: form.item.thirdParty ?? '',
    notifyCustomer: form.item.notifyCustomer,
    customerNotifiedAt: form.item.customerNotifiedAt?.slice(0, 10) ?? '',
    notes: form.item.notes ?? ''
  } : { ...emptyProcedure, creditApplicationId: applications[0]?.id ?? '', salesPointId: salesPoints[0]?.id ?? '' };

  return <RecordFormPage title={form.item ? 'Editar trámite' : 'Nuevo trámite'} open={form.open} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'procedure-data', label: 'Datos' }, { id: 'procedure-dates', label: 'Fechas' }, { id: 'procedure-notify', label: 'Notificación' }]}>
    {(v, set) => {
      const selectedSalesPoint = salesPoints.find((x) => x.id === v.salesPointId);
      return <Stack spacing={2}>
        <RecordFormSection id="procedure-data" title="Datos del trámite">
        <FieldGrid>
          <TextField required select label="Solicitud" value={v.creditApplicationId} onChange={(e) => set({ creditApplicationId: e.target.value })}>
            {applications.map((x) => <MenuItem key={x.id} value={x.id}>{x.number} - {x.customerName}</MenuItem>)}
          </TextField>
          <TextField select label="Sede / punto de venta" value={v.salesPointId} onChange={(e) => set({ salesPointId: e.target.value })}>
            <MenuItem value="">Sede por defecto</MenuItem>
            {salesPoints.map((x) => <MenuItem key={x.id} value={x.id}>{x.name} - {x.city}</MenuItem>)}
          </TextField>
        </FieldGrid>
        {selectedSalesPoint && <Alert severity="info">Tiempos de sede: SOAT {selectedSalesPoint.soatDays} dia(s), matricula {selectedSalesPoint.registrationDays} dia(s).</Alert>}
        <FieldGrid columns={3}>
          <TextField select label="Tipo" value={v.type} onChange={(e) => set({ type: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((x) => <MenuItem key={x} value={x}>{procedureType(x)}</MenuItem>)}
          </TextField>
          <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((x) => <MenuItem key={x} value={x}>{procedureStatus(x)}</MenuItem>)}
          </TextField>
          <TextField label="Responsable interno" value={v.responsible} onChange={(e) => set({ responsible: e.target.value })} />
        </FieldGrid>
        <TextField label="Tercero / proveedor" value={v.thirdParty} onChange={(e) => set({ thirdParty: e.target.value })} />
        </RecordFormSection>
        <RecordFormSection id="procedure-dates" title="Fechas del trámite">
        <FieldGrid columns={3}>
          <TextField label="Fecha inicio" type="date" value={v.startDate} onChange={(e) => set({ startDate: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Fecha estimada" type="date" value={v.estimatedDate} onChange={(e) => set({ estimatedDate: e.target.value })} helperText="Dejalo vacio para calcular por sede." InputLabelProps={{ shrink: true }} />
          <TextField label="Fecha finalizacion" type="date" value={v.completedAt} onChange={(e) => set({ completedAt: e.target.value })} InputLabelProps={{ shrink: true }} />
        </FieldGrid>
        </RecordFormSection>
        <RecordFormSection id="procedure-notify" title="Notificación y observaciones">
        <TextField label="Fecha notificacion cliente" type="date" value={v.customerNotifiedAt} onChange={(e) => set({ customerNotifiedAt: e.target.value })} InputLabelProps={{ shrink: true }} />
        <FormControlLabel control={<Checkbox checked={v.notifyCustomer} onChange={(e) => set({ notifyCustomer: e.target.checked })} />} label="Notificar cliente por WhatsApp" />
        <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={2} />
        </RecordFormSection>
      </Stack>;
    }}
  </RecordFormPage>;
}

function MotorcycleDeliveriesPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<MotorcycleDelivery[]>('/api/motorcycle-deliveries', []);
  const { data: applications = [], loading: applicationsLoading, error: applicationsError } = useResource<CreditApplication[]>('/api/credit-applications', []);
  const [form, setForm] = useRecordForm<MotorcycleDelivery>('entrega', rows);
  const [notice, setNotice] = useState<Notice>();
  const eligibleApplications = applications.filter((x) => x.status === 5 || x.status === 7 || x.id === form.item?.creditApplicationId);

  const save = async (payload: typeof emptyMotorcycleDelivery) => {
    const body = {
      ...payload,
      deliveryDate: new Date(payload.deliveryDate).toISOString(),
      responsibleAdvisor: payload.responsibleAdvisor || null,
      vin: payload.vin || null,
      chassisNumber: payload.chassisNumber || null,
      engineNumber: payload.engineNumber || null,
      plate: payload.plate || null,
      deliveryMileage: payload.deliveryMileage === '' ? null : Number(payload.deliveryMileage),
      deliveryProtocol: payload.deliveryProtocol || null,
      deliveryPhotoDataUrl: payload.deliveryPhotoDataUrl || null,
      deliveryPhotoFileName: payload.deliveryPhotoFileName || null,
      firstServiceScheduledAt: payload.firstServiceScheduledAt ? new Date(payload.firstServiceScheduledAt).toISOString() : null,
      status: Number(payload.status),
      notes: payload.notes || null
    };
    const { data } = form.item
      ? await api.put<MotorcycleDelivery>(`/api/motorcycle-deliveries/${form.item.id}`, body)
      : await api.post<MotorcycleDelivery>('/api/motorcycle-deliveries', body);
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    setNotice({ type: 'success', text: form.item ? 'Entrega actualizada.' : 'Entrega registrada.' });
  };

  if (form.open) {
    const close = () => setForm({ open: false });
    const pending = applicationsLoading || (!!form.requestedId && !form.item && loading);
    const formError = applicationsError || (form.requestedId && !form.item ? error : undefined);
    if (pending || formError || (form.requestedId && !form.item)) return <RecordFormUnavailable
      title={form.requestedId ? 'Editar entrega' : 'Nueva entrega'} loading={pending} error={formError} onBack={close} />;
    return <MotorcycleDeliveryDialog form={form} applications={eligibleApplications} onClose={close} onSave={save} />;
  }

  return <Stack spacing={3}>
    <Header title="Entregas de motos" action="Nueva entrega" onAction={() => setForm({ open: true })} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <EntityTable
      headers={['Numero', 'Cliente', 'Producto', 'Estado', 'Fecha', 'Tecnicos', 'Protocolo', 'Acciones']}
      empty="No hay entregas registradas"
      rows={rows.map((r) => [
        r.number,
        <Row primary={r.customerName} secondary={r.creditApplicationNumber} />,
        r.productName,
        <StatusChip label={deliveryStatus(r.status)} tone={r.status === 2 ? 'success' : r.status === 3 ? 'error' : 'warning'} />,
        <Row primary={new Date(r.deliveryDate).toLocaleString()} secondary={r.responsibleAdvisor ?? 'Sin asesor'} />,
        <Stack spacing={.5}>
          <Typography variant="body2">Chasis: {r.chassisNumber || '-'}</Typography>
          <Typography variant="body2">Motor: {r.engineNumber || '-'}</Typography>
          <Typography variant="body2">Placa: {r.plate || '-'}</Typography>
        </Stack>,
        <Stack spacing={1}>
          <DeliveryChecklist delivery={r} />
          <Row primary={r.deliveryPhotoDataUrl ? 'Foto registrada' : 'Sin foto'} secondary={r.firstServiceScheduledAt ? `Revision: ${new Date(r.firstServiceScheduledAt).toLocaleString()}` : 'Revision pendiente'} />
        </Stack>,
        <Actions onEdit={() => setForm({ open: true, item: r })} />
      ])}
    />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function DeliveryChecklist({ delivery }: { delivery: MotorcycleDelivery }) {
  const items = [
    ['Casco', delivery.helmetDelivered],
    ['SOAT', delivery.soatDelivered],
    ['Matricula', delivery.registrationDelivered],
    ['Garantia', delivery.warrantyManualDelivered],
    ['Acta', delivery.deliveryCertificateSigned],
    ['Checklist', delivery.preDeliveryChecklistCompleted],
    ['Foto', !!delivery.deliveryPhotoDataUrl]
  ];
  return <Stack direction="row" gap={.5} flexWrap="wrap">
    {items.map(([label, ok]) => <Chip key={String(label)} size="small" label={label} color={ok ? 'success' : undefined} variant={ok ? 'filled' : 'outlined'} />)}
  </Stack>;
}

function DeliveryPhotoPicker({ value, fileName, onChange }: { value?: string; fileName?: string; onChange: (value: string, fileName: string) => void }) {
  const [error, setError] = useState('');
  const handlePhoto = async (file?: File) => {
    if (!file) return;
    try {
      setError('');
      onChange(await normalizeDeliveryPhoto(file), file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    }
  };

  return <Stack spacing={1}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'stretch', sm: 'center' }}>
      <Box sx={{
        width: 150,
        height: 96,
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}>
        {value ? <Box component="img" src={value} alt="Foto de entrega" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Typography color="text.secondary" fontSize={13}>Foto entrega</Typography>}
      </Box>
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button variant="outlined" component="label" startIcon={<UploadFile />}>
            Adjuntar foto
            <input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handlePhoto(e.target.files?.[0])} />
          </Button>
          {value && <Button color="inherit" onClick={() => onChange('', '')}>Quitar</Button>}
        </Stack>
        <Typography variant="caption" color="text.secondary">{fileName || 'PNG, JPG o WebP hasta 1 MB.'}</Typography>
      </Stack>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
  </Stack>;
}

function MotorcycleDeliveryDialog({ form, applications, onClose, onSave }: DialogProps<MotorcycleDelivery, typeof emptyMotorcycleDelivery> & { applications: CreditApplication[] }) {
  const initial = form.item ? {
    creditApplicationId: form.item.creditApplicationId,
    deliveryDate: toInputDateTime(form.item.deliveryDate),
    responsibleAdvisor: form.item.responsibleAdvisor ?? '',
    vin: form.item.vin ?? '',
    chassisNumber: form.item.chassisNumber ?? '',
    engineNumber: form.item.engineNumber ?? '',
    plate: form.item.plate ?? '',
    deliveryMileage: form.item.deliveryMileage?.toString() ?? '',
    helmetDelivered: form.item.helmetDelivered,
    soatDelivered: form.item.soatDelivered,
    registrationDelivered: form.item.registrationDelivered,
    warrantyManualDelivered: form.item.warrantyManualDelivered,
    deliveryCertificateSigned: form.item.deliveryCertificateSigned,
    preDeliveryChecklistCompleted: form.item.preDeliveryChecklistCompleted,
    deliveryProtocol: form.item.deliveryProtocol ?? '',
    deliveryPhotoDataUrl: form.item.deliveryPhotoDataUrl ?? '',
    deliveryPhotoFileName: form.item.deliveryPhotoFileName ?? '',
    firstServiceScheduledAt: form.item.firstServiceScheduledAt ? toInputDateTime(form.item.firstServiceScheduledAt) : '',
    status: form.item.status,
    notes: form.item.notes ?? ''
  } : { ...emptyMotorcycleDelivery, creditApplicationId: applications[0]?.id ?? '' };

  return <RecordFormPage open={form.open} title={form.item ? 'Editar entrega' : 'Nueva entrega'} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'delivery-data', label: 'Entrega' }, { id: 'delivery-unit', label: 'Unidad' }, { id: 'delivery-proof', label: 'Evidencia' }, { id: 'delivery-checklist', label: 'Checklist' }]}>
    {(v, set) => <>
      <RecordFormSection id="delivery-data" title="Datos de la entrega">
      <TextField select label="Solicitud aprobada" value={v.creditApplicationId} onChange={(e) => set({ creditApplicationId: e.target.value })} disabled={!!form.item} fullWidth>
        {applications.map((x) => <MenuItem key={x.id} value={x.id}>{x.number} - {x.customerName} - {x.productName}</MenuItem>)}
      </TextField>
      <FieldGrid>
        <TextField type="datetime-local" label="Fecha entrega" value={v.deliveryDate} onChange={(e) => set({ deliveryDate: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} />
        <TextField label="Asesor responsable" value={v.responsibleAdvisor} onChange={(e) => set({ responsibleAdvisor: e.target.value })} fullWidth />
      </FieldGrid>
      <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })} fullWidth>
        {[1, 2, 3].map((x) => <MenuItem key={x} value={x}>{deliveryStatus(x)}</MenuItem>)}
      </TextField>
      </RecordFormSection>
      <RecordFormSection id="delivery-unit" title="Identificación de la unidad">
      <FieldGrid columns={3}>
        <TextField label="VIN" value={v.vin} onChange={(e) => set({ vin: e.target.value })} fullWidth />
        <TextField label="Numero chasis" value={v.chassisNumber} onChange={(e) => set({ chassisNumber: e.target.value })} fullWidth />
        <TextField label="Numero motor" value={v.engineNumber} onChange={(e) => set({ engineNumber: e.target.value })} fullWidth />
        <TextField label="Placa" value={v.plate} onChange={(e) => set({ plate: e.target.value })} fullWidth />
        <TextField type="number" label="Kilometraje" value={v.deliveryMileage} onChange={(e) => set({ deliveryMileage: e.target.value })} fullWidth />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="delivery-proof" title="Protocolo digital y evidencia">
      <TextField label="Protocolo por marca" value={v.deliveryProtocol} onChange={(e) => set({ deliveryProtocol: e.target.value })} fullWidth multiline minRows={2} helperText="Si se deja vacio, el sistema aplica un protocolo base segun la marca del producto." />
      <DeliveryPhotoPicker
        value={v.deliveryPhotoDataUrl}
        fileName={v.deliveryPhotoFileName}
        onChange={(deliveryPhotoDataUrl, deliveryPhotoFileName) => set({ deliveryPhotoDataUrl, deliveryPhotoFileName })}
      />
      </RecordFormSection>
      <RecordFormSection id="delivery-checklist" title="Checklist obligatorio y seguimiento">
      <Grid container spacing={1}>
        <Grid item xs={12} sm={6}><FormControlLabel control={<Checkbox checked={v.helmetDelivered} onChange={(e) => set({ helmetDelivered: e.target.checked })} />} label="Casco entregado" /></Grid>
        <Grid item xs={12} sm={6}><FormControlLabel control={<Checkbox checked={v.soatDelivered} onChange={(e) => set({ soatDelivered: e.target.checked })} />} label="SOAT entregado" /></Grid>
        <Grid item xs={12} sm={6}><FormControlLabel control={<Checkbox checked={v.registrationDelivered} onChange={(e) => set({ registrationDelivered: e.target.checked })} />} label="Matricula entregada" /></Grid>
        <Grid item xs={12} sm={6}><FormControlLabel control={<Checkbox checked={v.warrantyManualDelivered} onChange={(e) => set({ warrantyManualDelivered: e.target.checked })} />} label="Manual/garantia" /></Grid>
        <Grid item xs={12}><FormControlLabel control={<Checkbox checked={v.deliveryCertificateSigned} onChange={(e) => set({ deliveryCertificateSigned: e.target.checked })} />} label="Acta de entrega firmada" /></Grid>
        <Grid item xs={12}><FormControlLabel control={<Checkbox checked={v.preDeliveryChecklistCompleted} onChange={(e) => set({ preDeliveryChecklistCompleted: e.target.checked })} />} label="Checklist preentrega completado" /></Grid>
      </Grid>
      <TextField type="datetime-local" label="Primera revision" value={v.firstServiceScheduledAt} onChange={(e) => set({ firstServiceScheduledAt: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} helperText="Si queda vacia y la entrega se marca como entregada, se agenda automaticamente a 30 dias." />
      <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} fullWidth multiline minRows={2} />
      </RecordFormSection>
    </>}
  </RecordFormPage>;
}

type CreditTemplate = { id: 'solicitud-credito' | 'autorizacion-datos' | 'carta-aprobacion' | 'orden-entrega'; label: string; disabled?: (application: CreditApplication) => boolean; reason?: string };

const creditTemplates: CreditTemplate[] = [
  { id: 'solicitud-credito', label: 'Solicitud' },
  { id: 'autorizacion-datos', label: 'Datos' },
  { id: 'carta-aprobacion', label: 'Aprobacion', disabled: (x) => x.status !== 5 && x.status !== 7, reason: 'Disponible cuando la solicitud este aprobada.' },
  { id: 'orden-entrega', label: 'Entrega', disabled: (x) => x.status !== 5 && x.status !== 7, reason: 'Disponible cuando la solicitud este aprobada.' }
];

function CreditTemplateDownloads({ application, onDownload }: { application: CreditApplication; onDownload: (application: CreditApplication, template: CreditTemplate) => Promise<void> }) {
  return <Stack direction="row" gap={.5} flexWrap="wrap">
    {creditTemplates.map((template) => {
      const disabled = template.disabled?.(application) ?? false;
      return <Tooltip key={template.id} title={disabled ? template.reason ?? '' : `Descargar ${template.label}`}>
        <span>
          <IconButton
            size="small"
            color="primary"
            disabled={disabled}
            onClick={() => onDownload(application, template)}
            aria-label={`Descargar ${template.label}`}
          >
            <Download fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>;
    })}
  </Stack>;
}

function LeadsPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<Lead[]>('/api/leads', []);
  const [form, setForm] = useRecordForm<Lead>('prospecto', rows);
  const [confirm, setConfirm] = useState<Lead>();
  const [notice, setNotice] = useState<Notice>();
  const canDelete = useCanManage();

  const save = async (payload: typeof emptyLead) => {
    const body = {
      ...payload,
      firstNames: fullFirstNames(payload.firstName, payload.middleName, payload.firstNames),
      lastNames: fullLastNames(payload.lastName, payload.secondLastName, payload.lastNames),
      rating: Number(payload.rating)
    };
    const { data } = form.item
      ? await api.put<Lead>(`/api/leads/${form.item.id}`, body)
      : await api.post<Lead>('/api/leads', body);
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    setNotice({ type: 'success', text: form.item ? 'Prospecto actualizado.' : 'Prospecto creado.' });
  };

  const convert = async (lead: Lead) => {
    const { data } = await api.post<Lead>(`/api/leads/${lead.id}/convert`);
    setData(rows.map((x) => x.id === data.id ? data : x));
    setNotice({ type: 'success', text: 'Prospecto convertido a cliente.' });
  };

  const remove = async () => {
    if (!confirm) return;
    await api.delete(`/api/leads/${confirm.id}`);
    setData(rows.filter((x) => x.id !== confirm.id));
    setNotice({ type: 'success', text: 'Prospecto eliminado.' });
    setConfirm(undefined);
  };

  if (form.open) return form.requestedId && !form.item
    ? <RecordFormUnavailable title="Editar prospecto" loading={loading} error={error} onBack={() => setForm({ open: false })} />
    : <LeadDialog key={form.key} form={form} onClose={() => setForm({ open: false })} onSave={save} />;

  return <Stack spacing={3}>
    <Header title="Prospectos" action="Nuevo prospecto" onAction={() => setForm({ open: true })} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <EntityTable
      headers={['Primer nombre', 'Segundo nombre', 'Primer apellido', 'Segundo apellido', 'Email', 'Telefono', 'Fuente', 'Calificacion', 'Estado', 'Acciones']}
      empty="No hay prospectos registrados"
      rows={rows.map((r) => [
        r.firstName || r.firstNames || r.name,
        r.middleName || '-',
        r.lastName || r.lastNames,
        r.secondLastName || '-',
        r.email,
        r.phone,
        r.source,
        <StatusChip label={ratingLabel(r.rating)} tone={r.rating === 3 ? 'warning' : 'default'} />,
        r.converted ? <StatusChip label="Convertido" tone="success" /> : 'Abierto',
        <Actions onEdit={() => setForm({ open: true, item: r })} onConvert={!r.converted ? () => convert(r) : undefined} onDelete={canDelete ? () => setConfirm(r) : undefined} />
      ])}
    />
    <ConfirmDialog title="Eliminar prospecto" text={`Se eliminara ${confirm?.name}.`} open={!!confirm} onClose={() => setConfirm(undefined)} onConfirm={remove} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function PipelinePage() {
  const { data: stages = [], loading: loadingStages, error: stagesError, reload: reloadStages, setData: setStages } = useResource<DealStage[]>('/api/pipeline/stages', []);
  const { data: deals = [], loading: loadingDeals, error: dealsError, reload: reloadDeals, setData: setDeals } = useResource<Deal[]>('/api/pipeline/deals', []);
  const { data: customers = [], loading: loadingCustomers, error: customersError } = useResource<Customer[]>('/api/customers', []);
  const [form, setForm] = useRecordForm<Deal>('venta', deals);
  const [stageForm, setStageForm] = useRecordForm<DealStage>('etapa', stages);
  const [activityForm, setActivityForm] = useRecordForm<Activity>('seguimiento');
  const [confirm, setConfirm] = useState<Deal>();
  const [notice, setNotice] = useState<Notice>();
  const [draggingDealId, setDraggingDealId] = useState<string>();
  const [dragOverStageId, setDragOverStageId] = useState<string>();
  const canManage = useCanManage();
  const navigate = useNavigate();

  const saveDeal = async (payload: typeof emptyDeal) => {
    const body = {
      ...payload,
      customerId: payload.customerId || null,
      stageId: payload.stageId,
      value: Number(payload.value),
      closeProbability: Number(payload.closeProbability),
      status: Number(payload.status),
      estimatedCloseDate: new Date(payload.estimatedCloseDate).toISOString()
    };
    const { data } = form.item
      ? await api.put<Deal>(`/api/pipeline/deals/${form.item.id}`, body)
      : await api.post<Deal>('/api/pipeline/deals', body);
    setDeals(form.item ? deals.map((x) => x.id === data.id ? data : x) : [data, ...deals]);
    setNotice({ type: 'success', text: form.item ? 'Negocio actualizado.' : 'Negocio creado.' });
  };

  const saveStage = async (payload: { name: string; order: number; defaultProbability: number; active: boolean }) => {
    const body = { ...payload, order: Number(payload.order), defaultProbability: Number(payload.defaultProbability), active: Boolean(payload.active) };
    const { data } = stageForm.item
      ? await api.put<DealStage>(`/api/pipeline/stages/${stageForm.item.id}`, body)
      : await api.post<DealStage>('/api/pipeline/stages', body);
    setStages(stageForm.item ? stages.map((x) => x.id === data.id ? data : x) : [...stages, data].sort((a, b) => a.order - b.order));
    setNotice({ type: 'success', text: stageForm.item ? 'Etapa actualizada.' : 'Etapa creada.' });
  };

  const remove = async () => {
    if (!confirm) return;
    await api.delete(`/api/pipeline/deals/${confirm.id}`);
    setDeals(deals.filter((x) => x.id !== confirm.id));
    setNotice({ type: 'success', text: 'Negocio eliminado.' });
    setConfirm(undefined);
  };

  const saveActivity = async (payload: typeof emptyActivity) => {
    await api.post<Activity>('/api/activities', toActivityPayload(payload));
    setNotice({ type: 'success', text: 'Actividad registrada.' });
  };

  const visibleStages = stages.filter((stage) => stage.active);
  const defaultStageId = visibleStages[0]?.id ?? '';
  const moveDeal = async (deal: Deal, stage: DealStage) => {
    if (deal.stageId === stage.id) return;
    const previousDeals = deals;
    const movedDeal: Deal = {
      ...deal,
      stageId: stage.id,
      closeProbability: Number(stage.defaultProbability),
      status: dealStatusForStage(stage.name)
    };
    setDeals(deals.map((x) => x.id === deal.id ? movedDeal : x));
    setNotice({ type: 'info', text: `Moviendo a ${stage.name}...` });
    try {
      const { data } = await api.put<Deal>(`/api/pipeline/deals/${deal.id}`, {
        title: movedDeal.title,
        customerId: movedDeal.customerId || null,
        stageId: movedDeal.stageId,
        value: Number(movedDeal.value),
        closeProbability: Number(movedDeal.closeProbability),
        status: Number(movedDeal.status),
        estimatedCloseDate: new Date(movedDeal.estimatedCloseDate).toISOString()
      });
      setDeals((current) => (current ?? []).map((x) => x.id === data.id ? data : x));
      setNotice({ type: 'success', text: `Negocio movido a ${stage.name}.` });
    } catch (err) {
      setDeals(previousDeals);
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  if (form.open) return loadingStages || loadingCustomers || !!stagesError || !!customersError || (form.requestedId && !form.item)
    ? <RecordFormUnavailable title={form.requestedId ? 'Editar venta' : 'Nueva venta'} loading={loadingStages || loadingCustomers || loadingDeals} error={stagesError || customersError || dealsError} onBack={() => setForm({ open: false })} />
    : <DealDialog key={form.key} form={form} stages={visibleStages} customers={customers} defaultStageId={defaultStageId} onClose={() => setForm({ open: false })} onSave={saveDeal} />;
  if (stageForm.open && canManage) return stageForm.requestedId && !stageForm.item
    ? <RecordFormUnavailable title="Editar etapa" loading={loadingStages} error={stagesError} onBack={() => setStageForm({ open: false })} />
    : <StageDialog key={stageForm.key} form={stageForm} onClose={() => setStageForm({ open: false })} onSave={saveStage} />;
  if (activityForm.open) return loadingCustomers || loadingDeals || !!customersError || activityForm.requestedId
    ? <RecordFormUnavailable title="Nuevo seguimiento" loading={loadingCustomers || loadingDeals} error={customersError || dealsError} onBack={() => setActivityForm({ open: false })} />
    : <ActivityDialog key={activityForm.key} form={activityForm} customers={customers} deals={deals} onClose={() => setActivityForm({ open: false })} onSave={saveActivity} />;

  return <Stack spacing={3}>
    <Header title="Pipeline de ventas a credito" action="Nueva venta" onAction={() => setForm({ open: true })} onRefresh={() => { reloadStages(); reloadDeals(); }} secondaryAction={canManage ? { label: 'Nueva etapa', onClick: () => setStageForm({ open: true }) } : undefined} />
    <StatusBar loading={loadingStages || loadingDeals} error={stagesError || dealsError} />
    <Box className="kanban">{visibleStages.map((stage) => <Paper
      className={`kanbanColumn${dragOverStageId === stage.id ? ' kanbanColumnOver' : ''}`}
      key={stage.id}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setDragOverStageId(stage.id);
      }}
      onDragLeave={() => setDragOverStageId((current) => current === stage.id ? undefined : current)}
      onDrop={(event) => {
        event.preventDefault();
        const dealId = event.dataTransfer.getData('text/plain') || draggingDealId;
        const deal = deals.find((x) => x.id === dealId);
        setDraggingDealId(undefined);
        setDragOverStageId(undefined);
        if (deal) void moveDeal(deal, stage);
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Stack>
          <Typography fontWeight={800}>{stage.name}</Typography>
          <Typography color="text.secondary" fontSize={12}>{stage.defaultProbability}% pred.</Typography>
        </Stack>
        {canManage && <Tooltip title="Editar etapa"><IconButton size="small" onClick={() => setStageForm({ open: true, item: stage })}><Edit fontSize="small" /></IconButton></Tooltip>}
      </Stack>
      {deals.filter((d) => d.stageId === stage.id).map((deal) => {
        const dealCustomer = customers.find((x) => x.id === deal.customerId);
        const dealCustomerPhone = dealCustomer?.phone;
        return <Card
          key={deal.id}
          className={`kanbanCard${draggingDealId === deal.id ? ' kanbanCardDragging' : ''}`}
          draggable
          onDragStart={(event) => {
            setDraggingDealId(deal.id);
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', deal.id);
          }}
          onDragEnd={() => {
            setDraggingDealId(undefined);
            setDragOverStageId(undefined);
          }}
          sx={{ mt: 1 }}
        >
        <CardContent>
          <Stack direction="row" justifyContent="space-between" gap={1}>
            <Typography fontWeight={800}>{deal.title}</Typography>
            <StatusChip label={dealStatus(deal.status)} tone={deal.status === 2 ? 'success' : deal.status === 3 ? 'error' : 'default'} />
          </Stack>
          <Typography color="text.secondary">{money(deal.value)}</Typography>
          <LinearProgress variant="determinate" value={deal.closeProbability} sx={{ mt: 1 }} />
          <Actions
            onView={deal.customerId ? () => navigate(`/clientes/${deal.customerId}`) : undefined}
            onWhatsapp={dealCustomerPhone ? () => window.open(whatsappUrl(dealCustomerPhone), '_blank', 'noopener,noreferrer') : undefined}
            onActivity={() => setActivityForm({ open: true, item: { ...emptyActivity, title: `Seguimiento: ${deal.title}`, customerId: deal.customerId ?? '', dealId: deal.id } as Activity })}
            onEdit={() => setForm({ open: true, item: deal })}
            onDelete={canManage ? () => setConfirm(deal) : undefined}
            compact
          />
        </CardContent>
      </Card>;
      })}
    </Paper>)}</Box>
    <ConfirmDialog title="Eliminar negocio" text={`Se eliminara ${confirm?.title}.`} open={!!confirm} onClose={() => setConfirm(undefined)} onConfirm={remove} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function ActivitiesPage() {
  const { data: rows = [], loading, error, reload, setData } = useResource<Activity[]>('/api/activities', []);
  const { data: customers = [], loading: loadingCustomers } = useResource<Customer[]>('/api/customers', []);
  const { data: deals = [], loading: loadingDeals } = useResource<Deal[]>('/api/pipeline/deals', []);
  const [form, setForm] = useRecordForm<Activity>('actividad', rows);
  const [confirm, setConfirm] = useState<Activity>();
  const [reschedule, setReschedule] = useState<Activity>();
  const [notice, setNotice] = useState<Notice>();
  const [statusFilter, setStatusFilter] = useState<'open' | 'all' | 'done'>('open');
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'today' | 'upcoming'>('all');
  const canDelete = useCanManage();
  const overdueCount = rows.filter((x) => activityDueState(x) === 'overdue').length;
  const todayCount = rows.filter((x) => activityDueState(x) === 'today').length;
  const upcomingCount = rows.filter((x) => activityDueState(x) === 'upcoming').length;
  const completedCount = rows.filter((x) => x.status === 3).length;
  const visibleRows = rows.filter((row) => {
    const statusMatch = statusFilter === 'all' || (statusFilter === 'open' ? row.status === 1 || row.status === 2 : row.status === 3 || row.status === 4);
    const dueMatch = dueFilter === 'all' || activityDueState(row) === dueFilter;
    return statusMatch && dueMatch;
  });

  const save = async (payload: typeof emptyActivity) => {
    const { data } = form.item
      ? await api.put<Activity>(`/api/activities/${form.item.id}`, toActivityPayload(payload))
      : await api.post<Activity>('/api/activities', toActivityPayload(payload));
    setData(form.item ? rows.map((x) => x.id === data.id ? data : x) : [data, ...rows]);
    setNotice({ type: 'success', text: form.item ? 'Actividad actualizada.' : 'Actividad creada.' });
  };

  const updateActivity = async (activity: Activity, patch: Partial<Activity>, message: string) => {
    const { data } = await api.put<Activity>(`/api/activities/${activity.id}`, toActivityPayload({ ...activity, ...patch }));
    setData(rows.map((x) => x.id === data.id ? data : x));
    setNotice({ type: 'success', text: message });
  };

  const saveReschedule = async (scheduledAt: string) => {
    if (!reschedule) return;
    const reminderAt = reschedule.reminderAt
      ? moveReminderKeepingOffset(reschedule.scheduledAt, reschedule.reminderAt, scheduledAt)
      : undefined;
    await updateActivity(reschedule, { scheduledAt, reminderAt }, 'Actividad reprogramada.');
    setReschedule(undefined);
  };

  const remove = async () => {
    if (!confirm) return;
    await api.delete(`/api/activities/${confirm.id}`);
    setData(rows.filter((x) => x.id !== confirm.id));
    setNotice({ type: 'success', text: 'Actividad eliminada.' });
    setConfirm(undefined);
  };

  if (form.open) return loadingCustomers || loadingDeals || (form.requestedId && !form.item)
    ? <RecordFormUnavailable title={form.requestedId ? 'Editar actividad' : 'Nueva actividad'} loading={loadingCustomers || loadingDeals || loading} error={error} onBack={() => setForm({ open: false })} />
    : <ActivityDialog key={form.key} form={form} customers={customers} deals={deals} onClose={() => setForm({ open: false })} onSave={save} />;

  return <Stack spacing={3}>
    <Header title="Actividades" action="Nueva actividad" onAction={() => setForm({ open: true })} onRefresh={reload} />
    <StatusBar loading={loading} error={error} />
    <Grid container spacing={2}>
      <Grid item xs={12} md={3}><Metric label="Vencidas" value={overdueCount} /></Grid>
      <Grid item xs={12} md={3}><Metric label="Para hoy" value={todayCount} /></Grid>
      <Grid item xs={12} md={3}><Metric label="Proximas" value={upcomingCount} /></Grid>
      <Grid item xs={12} md={3}><Metric label="Completadas" value={completedCount} /></Grid>
    </Grid>
    <Card><CardContent>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2}>
        <Stack direction="row" gap={1} flexWrap="wrap">
          {[
            ['open', 'Abiertas'],
            ['all', 'Todas'],
            ['done', 'Cerradas']
          ].map(([value, label]) => <Button key={value} variant={statusFilter === value ? 'contained' : 'outlined'} onClick={() => setStatusFilter(value as typeof statusFilter)}>{label}</Button>)}
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          {[
            ['all', 'Todas las fechas'],
            ['overdue', 'Vencidas'],
            ['today', 'Hoy'],
            ['upcoming', 'Proximas']
          ].map(([value, label]) => <Button key={value} variant={dueFilter === value ? 'contained' : 'outlined'} onClick={() => setDueFilter(value as typeof dueFilter)}>{label}</Button>)}
        </Stack>
      </Stack>
    </CardContent></Card>
    <CompactRecordsTable key={`${statusFilter}|${dueFilter}`} label="Actividades" searchLabel="Buscar actividad" placeholder="Seguimiento, cliente, negocio o descripción"
      headers={[['Acciones', 195], ['Estado', 125], ['Seguimiento', 240], ['Tipo', 130], ['Cliente', 230], ['Negocio', 220], ['Fecha y hora', 190], ['Vencimiento', 160], ['Descripción', 300]]}
      empty="No hay actividades para los filtros seleccionados."
      rows={visibleRows.map((r) => ({ id: r.id,
        searchText: [r.title, r.description, typeLabel(r.type), r.customerName || customers.find(x => x.id === r.customerId)?.name, r.dealTitle || deals.find(x => x.id === r.dealId)?.title, activityStatus(r.status)].join(' '),
        cells: [
        <Actions
          onStart={r.status === 1 ? () => updateActivity(r, { status: 2 }, 'Actividad marcada en proceso.') : undefined}
          onComplete={r.status !== 3 ? () => updateActivity(r, { status: 3 }, 'Actividad completada.') : undefined}
          onReschedule={r.status === 1 || r.status === 2 ? () => setReschedule(r) : undefined}
          onCancel={r.status !== 4 ? () => updateActivity(r, { status: 4 }, 'Actividad cancelada.') : undefined}
          onEdit={() => setForm({ open: true, item: r })}
          onDelete={canDelete ? () => setConfirm(r) : undefined}
        />,
        <StatusChip label={activityStatus(r.status)} tone={activityTone(r)} />,
        r.title,
        typeLabel(r.type),
        r.customerName || customers.find((x) => x.id === r.customerId)?.name,
        r.dealTitle || deals.find((x) => x.id === r.dealId)?.title,
        new Date(r.scheduledAt).toLocaleString(),
        <Typography noWrap fontSize={12} color={activityDueState(r) === 'overdue' ? 'error.main' : 'text.secondary'}>{activityDueLabel(r)}</Typography>,
        r.description
      ] }))}
    />
    <RescheduleActivityDialog activity={reschedule} onClose={() => setReschedule(undefined)} onSave={saveReschedule} />
    <ConfirmDialog title="Eliminar actividad" text={`Se eliminara ${confirm?.title}.`} open={!!confirm} onClose={() => setConfirm(undefined)} onConfirm={remove} />
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function CommercialReportsPage() {
  const [from, setFrom] = useState(currentMonthStart);
  const [to, setTo] = useState(today);
  const { data, loading, error, reload } = useResource<CommercialReports>(`/api/commercial-reports?from=${from}&to=${to}`);
  const topQuoteCount = Math.max(1, ...(data?.topQuotedProducts.map((x) => x.quoteCount) ?? [1]));
  const cards: { label: string; value: ReactNode }[] = [
    { label: 'Cotizaciones', value: data?.summary.totalQuotes ?? 0 },
    { label: 'Convertidas a credito', value: data?.summary.quotesConvertedToCredit ?? 0 },
    { label: 'Conversion cotizacion', value: percent(data?.summary.quoteToCreditConversionRate) },
    { label: 'Creditos aprobados', value: data?.summary.approvedCredits ?? 0 },
    { label: 'Creditos rechazados', value: data?.summary.rejectedCredits ?? 0 },
    { label: 'Tasa aprobacion', value: percent(data?.summary.creditApprovalRate) },
    { label: 'Valor aprobado', value: money(data?.summary.approvedCreditAmount) }
  ];

  return <Stack spacing={3}>
    <Header title="Reportes comerciales" onRefresh={reload} />
    <Card><CardContent>
      <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems={{ xs: 'stretch', md: 'center' }}>
        <TextField label="Desde" type="date" value={from} onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
        <TextField label="Hasta" type="date" value={to} onChange={(e) => setTo(e.target.value)} InputLabelProps={{ shrink: true }} />
        <Button variant="outlined" onClick={reload}>Aplicar</Button>
      </Stack>
    </CardContent></Card>
    <StatusBar loading={loading} error={error} />
    <Grid container spacing={2}>{cards.map((card) => <Grid item xs={12} sm={6} md={card.label === 'Valor aprobado' ? 3 : 1.8} key={card.label}><Metric label={card.label} value={card.value} /></Grid>)}</Grid>
    <Card><CardContent>
      <Typography variant="h6" fontWeight={900} sx={{ mb: .5 }}>Efectividad por asesor</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Conversión: cotizaciones del período que llegaron a solicitud. Aprobación: créditos aprobados sobre los ya decididos. Las devoluciones cuentan solicitudes devueltas al menos una vez.</Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <ReportTable
          headers={['Asesor', 'Cotizaciones', 'A solicitud', 'Conversión', 'Solicitudes', 'Aprobados', 'Negados', 'Devueltos', 'Aprobación', 'Valor aprobado']}
          empty="Sin actividad comercial en el período"
          rows={(data?.salesBySeller ?? []).map((row) => [
            row.seller, row.quotes, row.convertedQuotes, percent(row.quoteConversionRate), row.applications,
            row.approvedCredits, row.rejectedCredits, row.returnedCredits, percent(row.approvalRate), money(row.approvedAmount)
          ])}
        />
      </Box>
    </CardContent></Card>
    <Grid container spacing={2}>
      <Grid item xs={12} lg={6}>
        <Card><CardContent>
          <Typography variant="h6" fontWeight={900} sx={{ mb: 1 }}>Cotizaciones por estado</Typography>
          <ReportTable
            headers={['Estado', 'Cantidad', 'Valor']}
            empty="Sin cotizaciones en el periodo"
            rows={(data?.quotesByStatus ?? []).map((row) => [
              <StatusChip label={row.status} tone={row.status.includes('Vencida') ? 'warning' : row.status.includes('Convertida') ? 'success' : 'default'} />,
              row.count,
              money(row.amount)
            ])}
          />
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} lg={6}>
        <Card><CardContent>
          <Typography variant="h6" fontWeight={900} sx={{ mb: 1 }}>Creditos aprobados/rechazados</Typography>
          <ReportTable
            headers={['Estado', 'Cantidad', 'Valor']}
            empty="Sin solicitudes de credito en el periodo"
            rows={(data?.creditsByStatus ?? []).map((row) => [
              <StatusChip label={row.status} tone={row.status === 'Aprobado' || row.status === 'Entregado' ? 'success' : row.status === 'Rechazado' || row.status === 'Desistido' ? 'error' : row.status === 'Credito en estudio' || row.status === 'Documentos pendientes' ? 'warning' : 'default'} />,
              row.count,
              money(row.amount)
            ])}
          />
        </CardContent></Card>
      </Grid>
      <Grid item xs={12} lg={6}>
        <Card><CardContent>
          <Typography variant="h6" fontWeight={900} sx={{ mb: 1 }}>Motos mas cotizadas</Typography>
          {(data?.topQuotedProducts?.length ?? 0) ? <Stack spacing={1.25}>
            {data!.topQuotedProducts.map((product) => <Box key={product.productId}>
              <Stack direction="row" justifyContent="space-between" gap={1}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={900} noWrap>{product.productName}</Typography>
                  <Typography color="text.secondary" fontSize={13} noWrap>{product.brand} {product.model} - {money(product.quotedAmount)}</Typography>
                </Box>
                <Chip size="small" label={`${product.quoteCount} cot.`} />
              </Stack>
              <LinearProgress variant="determinate" value={Math.min(100, product.quoteCount / topQuoteCount * 100)} sx={{ mt: .75 }} />
            </Box>)}
          </Stack> : <EmptyState text="Sin productos cotizados en el periodo" />}
        </CardContent></Card>
      </Grid>
    </Grid>
  </Stack>;
}

function LoginAccessReportPage() {
  const reportToday = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const reportWeekAgo = new Date(`${reportToday}T00:00:00Z`);
  reportWeekAgo.setUTCDate(reportWeekAgo.getUTCDate() - 6);
  const [fromDate, setFromDate] = useState(reportWeekAgo.toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(reportToday);
  const [outcome, setOutcome] = useState('');
  const [data, setData] = useState<LoginAccessReport>();
  const [reportPeriod, setReportPeriod] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateReport = async () => {
    if (!fromDate || !toDate || fromDate > toDate) {
      setError('Selecciona fechas válidas para el reporte.');
      return;
    }
    setLoading(true);
    setError('');
    setData(undefined);
    try {
      const { data: result } = await api.get<LoginAccessReport>('/api/access-logs', {
        params: { from: fromDate, to: toDate, ...(outcome ? { outcome } : {}) }
      });
      if (result.periodFrom !== fromDate || result.periodTo !== toDate
        || result.outcome !== (outcome || 'all') || result.items.length !== result.totalAccesses)
        throw new Error('El servidor aún no tiene la versión nueva del reporte. Actualiza la API CRM antes de imprimir.');
      setData(result);
      setReportPeriod(`${fromDate} al ${toDate} · ${outcome === 'success' ? 'Correctos' : outcome === 'failed' ? 'Fallidos' : 'Todos los estados'}`);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  return <Stack spacing={3}>
    <Header title="Ingresos de usuarios" />
    <Card><CardContent><Stack spacing={2}>
      <Box>
        <Typography variant="h5" fontWeight={900}>Generar reporte de accesos</Typography>
        <Typography color="text.secondary" fontSize={14}>Elige un periodo de hasta 31 días. Los registros se consultan solo cuando generas el reporte.</Typography>
      </Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
        <TextField type="date" label="Desde" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setData(undefined); }} InputLabelProps={{ shrink: true }} />
        <TextField type="date" label="Hasta" value={toDate} onChange={(event) => { setToDate(event.target.value); setData(undefined); }} InputLabelProps={{ shrink: true }} />
        <TextField select label="Estado" value={outcome} onChange={(event) => { setOutcome(event.target.value); setData(undefined); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">Todos</MenuItem><MenuItem value="success">Correctos</MenuItem><MenuItem value="failed">Fallidos</MenuItem>
        </TextField>
        <Button variant="contained" disabled={loading} onClick={() => void generateReport()}>{loading ? 'Generando...' : 'Generar reporte'}</Button>
      </Stack>
      <StatusBar loading={loading} error={error} />
    </Stack></CardContent></Card>
    {data && <Card><CardContent><Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
        <Box><Typography variant="h6" fontWeight={900}>Reporte listo para imprimir</Typography>
          <Typography color="text.secondary" fontSize={13}>{reportPeriod} · {data.items.length} registros</Typography></Box>
        <Button variant="outlined" startIcon={<Download />} onClick={() => window.print()} disabled={data.items.length === 0}>Imprimir o guardar como PDF</Button>
      </Stack>
      {data.items.length === 0 && <Alert severity="info">No se encontraron accesos en el periodo seleccionado.</Alert>}
      <Typography fontSize={13} color="text.secondary">Elige «Guardar como PDF» en el diálogo de impresión si necesitas descargarlo.</Typography>
    </Stack></CardContent></Card>}
    {data && data.items.length > 0 && <Box className="accessReportPrint">
      <header><h1>Reporte de ingresos de usuarios</h1><p>Periodo: {reportPeriod}</p><p>Generado: {formatLocalDateTime(new Date().toISOString())}</p></header>
      <div className="accessReportTotals">
        <span>Total: <strong>{data.totalAccesses}</strong></span>
        <span>Correctos: <strong>{data.successfulAccesses}</strong></span>
        <span>Fallidos: <strong>{data.failedAccesses}</strong></span>
      </div>
      <table><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Empresa</th><th>Resultado</th><th>IP</th><th>Navegador</th></tr></thead>
        <tbody>{data.items.map((item) => <tr key={item.id}>
          <td>{item.accessedAt.replace('T', ' ').slice(0, 16)}<br />{item.login}</td>
          <td><strong>{item.userName}</strong><br />{item.email ?? '-'}</td>
          <td>{item.companyName}</td>
          <td>{item.successful ? 'Correcto' : 'Fallido'}{!item.successful && item.failureReason ? ` · ${item.failureReason}` : ''}</td>
          <td>{item.ipAddress ?? '-'}</td>
          <td>{item.userAgent ?? '-'}</td>
        </tr>)}</tbody>
      </table>
    </Box>}
  </Stack>;
}

function SettingsPage() {
  type SettingsSection = 'general' | 'companies' | 'users' | 'erp' | 'salesPoints' | 'categories' | 'concepts' | 'promotions' | 'finance';
  const user = useAuthStore((s) => s.user);
  const activeCompanyId = useAuthStore((s) => s.activeCompanyId);
  const setActiveCompanyId = useAuthStore((s) => s.setActiveCompanyId);
  const canManage = useCanManage();
  const isAdmin = user?.roles.includes('Administrador') ?? false;
  const isGlobalAdmin = user?.email?.toLowerCase() === 'admin@demo.com';
  const [settingsParams] = useSearchParams();
  const openErpSection = isGlobalAdmin && settingsParams.get('seccion') === 'erp';
  const { data: companies = [], loading: loadingCompanies, error: companiesError, reload: reloadCompanies, setData: setCompanies } = useResource<Company[]>('/api/companies', []);
  const { data: users = [], loading: loadingUsers, error: usersError, reload: reloadUsers, setData: setUsers } = useResource<User[]>('/api/users', []);
  const { data: products = [], loading: loadingProducts, error: productsError } = useResource<Product[]>('/api/products', []);
  const { data: productCategories = [], loading: loadingProductCategories, error: productCategoriesError, reload: reloadProductCategories, setData: setProductCategories } = useResource<ProductCategory[]>('/api/product-categories', []);
  const { data: financialSettings, loading: loadingFinancialSettings, error: financialSettingsError, reload: reloadFinancialSettings, setData: setFinancialSettings } = useResource<FinancialSettings>('/api/financial-settings');
  const { data: quoteChargeConcepts = [], loading: loadingQuoteChargeConcepts, error: quoteChargeConceptsError, reload: reloadQuoteChargeConcepts, setData: setQuoteChargeConcepts } = useResource<QuoteChargeConcept[]>('/api/quote-charge-concepts', []);
  const { data: salesPoints = [], loading: loadingSalesPoints, error: salesPointsError, reload: reloadSalesPoints, setData: setSalesPoints } = useResource<SalesPoint[]>('/api/sales-points', []);
  const { data: promotions = [], loading: loadingPromotions, error: promotionsError, reload: reloadPromotions, setData: setPromotions } = useResource<Promotion[]>('/api/promotions', []);
  const [companyForm, setCompanyForm] = useRecordForm<Company>('empresa', companies);
  const [userForm, setUserForm] = useRecordForm<User>('usuario', users);
  const [productCategoryForm, setProductCategoryForm] = useRecordForm<ProductCategory>('categoria', productCategories);
  const [financialForm, setFinancialForm] = useRecordForm<FinancialSettings>('finanzas', financialSettings ? [financialSettings] : []);
  const [quoteChargeConceptForm, setQuoteChargeConceptForm] = useRecordForm<QuoteChargeConcept>('concepto', quoteChargeConcepts);
  const [salesPointForm, setSalesPointForm] = useRecordForm<SalesPoint>('sede', salesPoints);
  const [promotionForm, setPromotionForm] = useRecordForm<Promotion>('promocion', promotions);
  const [notice, setNotice] = useState<Notice>();
  const [settingsSection, setSettingsSection] = useState<SettingsSection>(openErpSection ? 'erp' : 'general');
  const [expandedSettingsGroup, setExpandedSettingsGroup] = useState('empresa');
  const [userSearch, setUserSearch] = useState('');
  const [userRole, setUserRole] = useState('');
  const [userPage, setUserPage] = useState(0);
  const currentCompanyId = isGlobalAdmin ? activeCompanyId ?? user?.companyId : user?.companyId;
  const currentCompanyName = companies.find((company) => company.id === currentCompanyId)?.name ?? currentCompanyId ?? '';
  const [erpIntegration, setErpIntegration] = useState<ErpIntegrationState>();
  const [erpSelection, setErpSelection] = useState<number | ''>('');
  const [erpLoading, setErpLoading] = useState(false);
  const [erpSaving, setErpSaving] = useState(false);
  const [erpError, setErpError] = useState('');

  const reloadErpIntegration = useCallback(async () => {
    if (!isGlobalAdmin || !currentCompanyId) return;
    setErpLoading(true);
    setErpError('');
    try {
      const { data } = await api.get<ErpIntegrationState>('/api/erp-integration');
      setErpIntegration(data);
      setErpSelection(data.selectedCompanyId ?? '');
    } catch (error) {
      setErpError(apiError(error));
    } finally {
      setErpLoading(false);
    }
  }, [currentCompanyId, isGlobalAdmin]);

  useEffect(() => { void reloadErpIntegration(); }, [reloadErpIntegration]);

  const saveErpIntegration = async () => {
    if (erpSelection === '') return;
    setErpSaving(true);
    try {
      const { data } = await api.put<ErpIntegrationState>('/api/erp-integration/company', { erpCompanyId: erpSelection });
      setErpIntegration(data);
      setNotice({ type: 'success', text: `Empresa vinculada con ${data.selectedCompanyName ?? 'el ERP'}.` });
    } catch (error) {
      setNotice({ type: 'error', text: apiError(error) });
    } finally {
      setErpSaving(false);
    }
  };

  useEffect(() => {
    if (isGlobalAdmin && !activeCompanyId && user?.companyId) {
      setActiveCompanyId(user.companyId);
    }
  }, [activeCompanyId, isGlobalAdmin, setActiveCompanyId, user?.companyId]);

  useEffect(() => {
    if (!isGlobalAdmin || !activeCompanyId) return;
    reloadUsers();
    reloadProductCategories();
    reloadFinancialSettings();
    reloadQuoteChargeConcepts();
    reloadSalesPoints();
    reloadPromotions();
  }, [activeCompanyId, isGlobalAdmin]);

  const saveCompany = async (payload: typeof emptyCompany) => {
    if (!companyForm.item && !isGlobalAdmin) {
      setNotice({ type: 'error', text: 'Solo el administrador global puede crear empresas.' });
      return;
    }

    const body = {
      name: payload.name,
      subdomain: payload.subdomain,
      customDomain: payload.customDomain || null,
      logoDataUrl: payload.logoDataUrl || null,
      applianceLogoDataUrl: payload.applianceLogoDataUrl || null,
      externalInventoryDatabaseName: payload.externalInventoryDatabaseName || null,
      active: Boolean(payload.active)
    };
    const { data } = companyForm.item
      ? await api.put<Company>(`/api/companies/${companyForm.item.id}`, body)
      : await api.post<Company>('/api/companies', body);
    setCompanies(companyForm.item ? companies.map((x) => x.id === data.id ? data : x) : [...companies, data].sort((a, b) => a.name.localeCompare(b.name)));
    setNotice({ type: 'success', text: companyForm.item ? 'Empresa actualizada.' : 'Empresa creada con roles y etapas iniciales.' });
  };

  const saveUser = async (payload: typeof emptyUser) => {
    const isAdministrator = payload.roles.includes('Administrador');
    const isSupervisor = payload.roles.includes('Supervisor');
    const isCreditApprover = payload.roles.includes('Aprobador de créditos');
    const companyId = isGlobalAdmin ? payload.companyId : user?.companyId ?? payload.companyId;
    const body = {
      ...payload,
      companyId,
      salesPointId: isAdministrator || isSupervisor || isCreditApprover ? null : payload.salesPointId || null,
      supervisedSalesPointIds: isSupervisor ? payload.supervisedSalesPointIds : []
    };
    const { data } = userForm.item
      ? await api.put<User>(`/api/users/${userForm.item.id}`, body)
      : await api.post<User>('/api/users', body);
    setUsers(userForm.item
      ? users.map((x) => x.id === data.id ? data : x).sort((a, b) => a.fullName.localeCompare(b.fullName))
      : [...users, data].sort((a, b) => a.fullName.localeCompare(b.fullName)));
    setNotice({ type: 'success', text: userForm.item ? 'Usuario actualizado.' : 'Usuario creado.' });
  };

  const saveFinancialSettings = async (payload: typeof emptyFinancialSettings) => {
    const factorMonthlyRate = parseQuoteRateFactor(payload.factorMonthlyRate);
    if (factorMonthlyRate === undefined) throw new Error(quoteRateFactorError);
    const body = {
      minimumWage: Number(payload.minimumWage),
      consumerAnnualRate: Number(payload.consumerAnnualRate),
      lowAmountAnnualRate: Number(payload.lowAmountAnnualRate),
      factorMonthlyRate,
      maxTermMonths: Number(payload.maxTermMonths),
      paymentRounding: Number(payload.paymentRounding),
      useMontelibanoTable: Boolean(payload.useMontelibanoTable),
      active: Boolean(payload.active)
    };
    const { data } = await api.put<FinancialSettings>('/api/financial-settings', body);
    setFinancialSettings(data);
    setNotice({ type: 'success', text: 'Configuracion financiera actualizada.' });
  };

  const saveProductCategory = async (payload: typeof emptyProductCategory) => {
    const body = {
      name: payload.name,
      description: payload.description || null,
      quoteAsBundle: Boolean(payload.quoteAsBundle),
      active: Boolean(payload.active)
    };
    const { data } = productCategoryForm.item
      ? await api.put<ProductCategory>(`/api/product-categories/${productCategoryForm.item.id}`, body)
      : await api.post<ProductCategory>('/api/product-categories', body);
    setProductCategories(productCategoryForm.item ? productCategories.map((x) => x.id === data.id ? data : x) : [...productCategories, data].sort((a, b) => a.name.localeCompare(b.name)));
    setNotice({ type: 'success', text: productCategoryForm.item ? 'Categoria actualizada.' : 'Categoria creada.' });
  };

  const saveQuoteChargeConcept = async (payload: typeof emptyQuoteChargeConcept) => {
    const body = {
      name: payload.name,
      code: payload.code,
      calculationGroup: payload.calculationGroup,
      defaultValueSource: payload.defaultValueSource,
      defaultAmount: Number(payload.defaultAmount),
      order: Number(payload.order),
      active: Boolean(payload.active)
    };
    const { data } = quoteChargeConceptForm.item
      ? await api.put<QuoteChargeConcept>(`/api/quote-charge-concepts/${quoteChargeConceptForm.item.id}`, body)
      : await api.post<QuoteChargeConcept>('/api/quote-charge-concepts', body);
    setQuoteChargeConcepts(quoteChargeConceptForm.item
      ? quoteChargeConcepts.map((x) => x.id === data.id ? data : x).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
      : [...quoteChargeConcepts, data].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)));
    setNotice({ type: 'success', text: quoteChargeConceptForm.item ? 'Concepto actualizado.' : 'Concepto creado.' });
  };

  const saveSalesPoint = async (payload: typeof emptySalesPoint) => {
    const rates = payload.rates.map((rate, index) => {
      const factorMonthlyRate = parseQuoteRateFactor(rate.factorMonthlyRate);
      if (factorMonthlyRate === undefined) throw new Error(`Tasa «${rate.name.trim() || index + 1}»: ${quoteRateFactorError}`);
      return { id: rate.id || null, name: rate.name, factorMonthlyRate, maxTermMonths: Number(rate.maxTermMonths), active: Boolean(rate.active) };
    });
    const defaultRate = rates.find((rate) => rate.active) ?? rates[0];
    const body = {
      name: payload.name,
      code: payload.code,
      city: payload.city,
      address: payload.address || null,
      phone: payload.phone || null,
      mainBrand: payload.mainBrand,
      brandLogoDataUrl: payload.brandLogoDataUrl || null,
      factorMonthlyRate: Number(defaultRate?.factorMonthlyRate ?? payload.factorMonthlyRate),
      maxTermMonths: Number(defaultRate?.maxTermMonths ?? payload.maxTermMonths),
      quoteValidityDays: Number(payload.quoteValidityDays),
      deliveryMode: payload.deliveryMode,
      soatDays: Number(payload.soatDays),
      registrationDays: Number(payload.registrationDays),
      soatProvider: payload.soatProvider || null,
      registrationAgent: payload.registrationAgent || null,
      commercialTerms: payload.commercialTerms || null,
      externalInventoryWarehouseCodes: payload.externalInventoryWarehouseCodes || null,
      rates,
      active: Boolean(payload.active)
    };
    const { data } = salesPointForm.item
      ? await api.put<SalesPoint>(`/api/sales-points/${salesPointForm.item.id}`, body)
      : await api.post<SalesPoint>('/api/sales-points', body);
    setSalesPoints(salesPointForm.item ? salesPoints.map((x) => x.id === data.id ? data : x) : [...salesPoints, data].sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name)));
    setNotice({ type: 'success', text: salesPointForm.item ? 'Sede actualizada.' : 'Sede creada.' });
  };

  const savePromotion = async (payload: typeof emptyPromotion) => {
    const body = {
      name: payload.name,
      code: payload.code,
      discountType: payload.discountType,
      discountValue: Number(payload.discountValue),
      productId: payload.productId || null,
      brand: payload.brand || null,
      color: payload.color || null,
      salesPointId: null,
      salesPointIds: payload.salesPointIds,
      validFrom: payload.validFrom,
      validUntil: payload.validUntil,
      active: Boolean(payload.active)
    };
    const { data } = promotionForm.item
      ? await api.put<Promotion>(`/api/promotions/${promotionForm.item.id}`, body)
      : await api.post<Promotion>('/api/promotions', body);
    setPromotions(promotionForm.item ? promotions.map((x) => x.id === data.id ? data : x) : [data, ...promotions]);
    setNotice({ type: 'success', text: promotionForm.item ? 'Promocion actualizada.' : 'Promocion creada.' });
  };

  const activeCompanies = companies.filter((x) => x.active);
  const userDialogCompanies = activeCompanies;
  const settingsGroups: { id: string; title: string; items: { id: SettingsSection; label: string }[] }[] = [
    { id: 'empresa', title: 'Empresa y acceso', items: [
      ...(isAdmin ? [{ id: 'companies' as const, label: 'Empresas' }, { id: 'users' as const, label: 'Usuarios' }] : []),
      ...(isGlobalAdmin ? [{ id: 'erp' as const, label: 'Conexión con el ERP' }] : [])
    ] },
    { id: 'ventas', title: 'Ventas y cotizaciones', items: [
      { id: 'salesPoints' as const, label: 'Sedes y puntos de venta' },
      { id: 'categories' as const, label: 'Categorías de productos' },
      { id: 'concepts' as const, label: 'Conceptos de cotización' },
      { id: 'promotions' as const, label: 'Promociones' }
    ] },
    ...(canManage ? [{ id: 'finanzas', title: 'Finanzas', items: [{ id: 'finance' as const, label: 'Configuración financiera' }] }] : [])
  ].filter((group) => group.items.length > 0);
  const selectedSettingsLabel = settingsSection === 'general' ? 'General'
    : settingsGroups.flatMap((group) => group.items).find((item) => item.id === settingsSection)?.label ?? 'Configuración';
  const normalizedUserSearch = userSearch.trim().toLocaleLowerCase('es');
  const filteredUsers = users.filter((item) =>
    (!userRole || item.roles.includes(userRole))
    && (!normalizedUserSearch || [item.fullName, item.login, item.email,
      companies.find((company) => company.id === item.companyId)?.name ?? '']
      .some((value) => value.toLocaleLowerCase('es').includes(normalizedUserSearch))));
  const userPageCount = Math.max(1, Math.ceil(filteredUsers.length / 10));
  const visibleUsers = filteredUsers.slice(userPage * 10, (userPage + 1) * 10);

  useEffect(() => { setUserPage(0); }, [userSearch, userRole]);
  useEffect(() => { if (userPage >= userPageCount) setUserPage(userPageCount - 1); }, [userPage, userPageCount]);

  const editorSection: SettingsSection | undefined = companyForm.open && isAdmin ? 'companies'
    : userForm.open && isAdmin ? 'users'
      : financialForm.open && canManage ? 'finance'
        : salesPointForm.open && canManage ? 'salesPoints'
          : productCategoryForm.open && canManage ? 'categories'
            : quoteChargeConceptForm.open && canManage ? 'concepts'
              : promotionForm.open && canManage ? 'promotions' : undefined;

  useEffect(() => {
    if (!editorSection) return;
    setSettingsSection(editorSection);
    setExpandedSettingsGroup(editorSection === 'companies' || editorSection === 'users' ? 'empresa' : editorSection === 'finance' ? 'finanzas' : 'ventas');
  }, [editorSection]);

  const editorState = (title: string, loading: boolean, error: string, close: () => void, unavailable: string) =>
    <Stack spacing={2}>
      <Header title={title} secondaryAction={{ label: 'Volver a configuración', onClick: close }} />
      <StatusBar loading={loading} error={error} />
      {!loading && !error && <Alert severity="warning">{unavailable}</Alert>}
    </Stack>;

  if (editorSection === 'companies') {
    const close = () => setCompanyForm({ open: false });
    if (!companyForm.requestedId && !companyForm.item && !isGlobalAdmin) return editorState('Empresas', false, '', close, 'Solo el administrador global puede crear empresas.');
    if (companyForm.requestedId && !companyForm.item) return editorState('Editar empresa', loadingCompanies, companiesError, close, 'La empresa no está disponible.');
    return <CompanyDialog form={companyForm} onClose={close} onSave={saveCompany} />;
  }
  if (editorSection === 'users') {
    const close = () => setUserForm({ open: false });
    const loading = loadingCompanies || loadingSalesPoints || (!!userForm.requestedId && loadingUsers);
    const error = companiesError || salesPointsError || (userForm.requestedId ? usersError : '');
    if (loading || error || (userForm.requestedId && !userForm.item)) return editorState('Usuarios', loading, error, close, 'El usuario no está disponible.');
    return <UserDialog form={userForm} companies={userDialogCompanies} salesPoints={salesPoints.filter((x) => x.active)} defaultCompanyId={currentCompanyId} onClose={close} onSave={saveUser} />;
  }
  if (editorSection === 'finance') {
    const close = () => setFinancialForm({ open: false });
    if (loadingFinancialSettings || financialSettingsError || !financialSettings || (financialForm.requestedId && !financialForm.item)) return editorState('Configuración financiera', loadingFinancialSettings, financialSettingsError, close, 'La configuración financiera no está disponible.');
    return <FinancialSettingsDialog form={{ ...financialForm, item: financialSettings }} onClose={close} onSave={saveFinancialSettings} />;
  }
  if (editorSection === 'salesPoints') {
    const close = () => setSalesPointForm({ open: false });
    if (salesPointForm.requestedId && !salesPointForm.item) return editorState('Editar sede', loadingSalesPoints, salesPointsError, close, 'La sede no está disponible.');
    return <SalesPointDialog form={salesPointForm} onClose={close} onSave={saveSalesPoint} />;
  }
  if (editorSection === 'categories') {
    const close = () => setProductCategoryForm({ open: false });
    if (productCategoryForm.requestedId && !productCategoryForm.item) return editorState('Editar categoría', loadingProductCategories, productCategoriesError, close, 'La categoría no está disponible.');
    return <ProductCategoryDialog form={productCategoryForm} onClose={close} onSave={saveProductCategory} />;
  }
  if (editorSection === 'concepts') {
    const close = () => setQuoteChargeConceptForm({ open: false });
    if (quoteChargeConceptForm.requestedId && !quoteChargeConceptForm.item) return editorState('Editar concepto', loadingQuoteChargeConcepts, quoteChargeConceptsError, close, 'El concepto no está disponible.');
    return <QuoteChargeConceptDialog form={quoteChargeConceptForm} onClose={close} onSave={saveQuoteChargeConcept} />;
  }
  if (editorSection === 'promotions') {
    const close = () => setPromotionForm({ open: false });
    const loading = loadingProducts || loadingSalesPoints || (!!promotionForm.requestedId && loadingPromotions);
    const error = productsError || salesPointsError || (promotionForm.requestedId ? promotionsError : '');
    if (loading || error || (promotionForm.requestedId && !promotionForm.item)) return editorState('Promociones', loading, error, close, 'La promoción no está disponible.');
    return <PromotionDialog form={promotionForm} products={products.filter((x) => x.active)} salesPoints={salesPoints.filter((x) => x.active)} onClose={close} onSave={savePromotion} />;
  }

  return <Stack spacing={3}>
    <Header title="Configuración" onRefresh={() => { reloadCompanies(); reloadUsers(); reloadProductCategories(); reloadFinancialSettings(); reloadQuoteChargeConcepts(); reloadSalesPoints(); reloadPromotions(); void reloadErpIntegration(); }} />
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '248px minmax(0, 1fr)' }, gap: 2, alignItems: 'start' }}>
      <Card sx={{ position: { md: 'sticky' }, top: { md: 20 } }}><CardContent sx={{ p: 1.5 }}>
        <Stack spacing={0.75}>
          <Typography variant="overline" color="text.secondary" sx={{ px: 1 }}>Secciones</Typography>
          <Button fullWidth variant={settingsSection === 'general' ? 'contained' : 'text'}
            sx={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setSettingsSection('general')}>General</Button>
          {settingsGroups.map((group) => <Box key={group.id}>
            <Button fullWidth onClick={() => setExpandedSettingsGroup((current) => current === group.id ? '' : group.id)}
              endIcon={<ExpandMore sx={{ transform: expandedSettingsGroup === group.id ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />}
              aria-expanded={expandedSettingsGroup === group.id}
              sx={{ justifyContent: 'space-between', textAlign: 'left', color: 'text.primary', fontWeight: 800 }}>{group.title}</Button>
            {expandedSettingsGroup === group.id && <Stack spacing={0.25} sx={{ pl: 1, pb: 1 }}>
              {group.items.map((item) => <Button key={item.id} fullWidth size="small"
                variant={settingsSection === item.id ? 'contained' : 'text'}
                onClick={() => setSettingsSection(item.id)}
                sx={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: settingsSection === item.id ? 800 : 500 }}>
                {item.label}
              </Button>)}
            </Stack>}
          </Box>)}
        </Stack>
      </CardContent></Card>
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <Box><Typography variant="h5" fontWeight={900}>{selectedSettingsLabel}</Typography>
          <Typography color="text.secondary" fontSize={13}>Administra esta opción sin perder de vista el resto de la configuración.</Typography></Box>
    {settingsSection === 'general' && <Card><CardContent><Grid container spacing={2}>
      <Grid item xs={12} md={6}><TextField fullWidth label="API URL" value={import.meta.env.VITE_API_URL ?? ''} InputProps={{ readOnly: true }} /></Grid>
      <Grid item xs={12} md={6}>{isGlobalAdmin
        ? <TextField fullWidth select label="Empresa activa" value={currentCompanyId ?? ''} onChange={(e) => setActiveCompanyId(e.target.value)}>
            {companies.map((company) => <MenuItem key={company.id} value={company.id}>{company.name} ({company.subdomain})</MenuItem>)}
          </TextField>
        : <TextField fullWidth label="Empresa activa" value={currentCompanyName} InputProps={{ readOnly: true }} />}
      </Grid>
      <Grid item xs={12}><Chip icon={<CheckCircle />} label={`Sesion activa: ${user?.fullName ?? user?.email} (${user?.roles.join(', ')})`} /></Grid>
    </Grid></CardContent></Card>}
    {settingsSection === 'finance' && canManage && <Card><CardContent><Stack spacing={2}>
      <Typography variant="h6" fontWeight={800}>Parámetros financieros</Typography>
      <Button
        variant="outlined"
        startIcon={<Edit />}
        disabled={loadingFinancialSettings || !financialSettings}
        onClick={() => setFinancialForm({ open: true, item: financialSettings })}
      >
        Configuracion financiera
      </Button>
      <StatusBar loading={loadingFinancialSettings} error={financialSettingsError} />
    </Stack></CardContent></Card>}
    {settingsSection === 'erp' && isGlobalAdmin && <Card><CardContent><Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'flex-start' }} justifyContent="space-between" gap={1}>
        <Box>
          <Typography variant="h5" fontWeight={900}>Conexión con el ERP</Typography>
          <Typography color="text.secondary" fontSize={14}>Vincula la empresa del ERP que proveerá los productos y recibirá los créditos aprobados de {currentCompanyName}.</Typography>
        </Box>
        {openErpSection && <Button component={NavLink} to="/productos" variant="outlined" sx={{ flexShrink: 0 }}>Volver a Productos</Button>}
      </Stack>
      {erpIntegration?.selectedCompanyId && <Alert severity="success">Vinculada con {erpIntegration.selectedCompanyName} · NIT {erpIntegration.selectedCompanyNit}</Alert>}
      {erpIntegration?.selectedCompanyId && !erpIntegration.sendingEnabled && <Alert severity="warning">Empresa vinculada. El envío automático está pendiente de habilitar en el servidor.</Alert>}
      {!erpIntegration?.available && <Alert severity="info">{erpIntegration?.message ?? 'Consultando empresas disponibles en el ERP.'}</Alert>}
      <StatusBar loading={erpLoading} error={erpError} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
        <TextField fullWidth select label="Empresa del ERP" value={erpSelection}
          disabled={!erpIntegration?.available || erpLoading || erpSaving || erpIntegration.companies.length === 0}
          onChange={(event) => setErpSelection(Number(event.target.value))}>
          {erpIntegration?.companies.map((company) => <MenuItem key={company.id} value={company.id}>{company.name} · NIT {company.nit}</MenuItem>)}
        </TextField>
        <Button variant="contained" onClick={() => void saveErpIntegration()}
          disabled={erpSelection === '' || erpSaving || erpLoading || !erpIntegration?.available || erpSelection === erpIntegration.selectedCompanyId}>
          {erpSaving ? 'Guardando...' : 'Guardar conexión'}
        </Button>
        <Button variant="outlined" onClick={() => void reloadErpIntegration()} disabled={erpLoading}>Comprobar</Button>
      </Stack>
    </Stack></CardContent></Card>}
    {settingsSection === 'concepts' && <Card><CardContent>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
          <Box>
            <Typography variant="h5" fontWeight={900}>Conceptos de cotizacion</Typography>
            <Typography color="text.secondary" fontSize={14}>Campos que aparecen en Nueva cotizacion y se suman al calculo financiero.</Typography>
          </Box>
          {canManage && <Button variant="contained" startIcon={<Add />} onClick={() => setQuoteChargeConceptForm({ open: true })}>Nuevo concepto</Button>}
        </Stack>
        <StatusBar loading={loadingQuoteChargeConcepts} error={quoteChargeConceptsError} />
        <EntityTable
          headers={['Orden', 'Concepto', 'Grupo', 'Valor sugerido', 'Estado', 'Acciones']}
          empty="No hay conceptos de cotizacion configurados"
          rows={quoteChargeConcepts.map((concept) => [
            concept.order,
            <Box><Typography fontWeight={800}>{concept.name}</Typography><Typography color="text.secondary" fontSize={12}>{concept.code}</Typography></Box>,
            concept.calculationGroup,
            quoteChargeDefaultSourceLabel(concept.defaultValueSource, concept.defaultAmount),
            <StatusChip label={concept.active ? 'Activo' : 'Inactivo'} tone={concept.active ? 'success' : 'default'} />,
            <Actions onEdit={canManage ? () => setQuoteChargeConceptForm({ open: true, item: concept }) : undefined} />
          ])}
        />
      </Stack>
    </CardContent></Card>}
    {settingsSection === 'salesPoints' && <Card><CardContent>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
          <Box>
            <Typography variant="h5" fontWeight={900}>Sedes / puntos de venta</Typography>
            <Typography color="text.secondary" fontSize={14}>Base para tasas por sede, logos de marca, tramites, promociones y entregas.</Typography>
          </Box>
          {canManage && <Button variant="contained" startIcon={<Add />} onClick={() => setSalesPointForm({ open: true })}>Nueva sede</Button>}
        </Stack>
        <StatusBar loading={loadingSalesPoints} error={salesPointsError} />
        <EntityTable
          headers={['Marca', 'Sede', 'Ciudad', 'Entrega', 'Tasa', 'Inventario', 'Tramites', 'Estado', 'Acciones']}
          empty="No hay sedes registradas"
          rows={salesPoints.map((point) => [
            <Stack direction="row" spacing={1} alignItems="center">
              {point.brandLogoDataUrl && <Box component="img" src={point.brandLogoDataUrl} alt={point.mainBrand} sx={{ width: 42, height: 28, objectFit: 'contain' }} />}
              <Typography fontWeight={800}>{point.mainBrand}</Typography>
            </Stack>,
            <Box><Typography fontWeight={800}>{point.name}</Typography><Typography color="text.secondary" fontSize={12}>{point.code}</Typography></Box>,
            point.city,
            point.deliveryMode === 'Completa' ? 'Completa' : 'Con SOAT',
            <Stack spacing={.4}>{point.rates?.filter((rate) => rate.active).map((rate) => <Chip key={rate.id} size="small" label={`${rate.name}: ${formatQuoteRateFactor(rate.factorMonthlyRate)} %`} />)}</Stack>,
            <Box>
              <Typography fontSize={12.5}>{point.externalInventoryWarehouseCodes || 'Sin bodegas'}</Typography>
              <Typography color="text.secondary" fontSize={11.5}>Definidas por sede</Typography>
            </Box>,
            `SOAT ${point.soatDays}d · Matricula ${point.registrationDays}d`,
            <StatusChip label={point.active ? 'Activa' : 'Inactiva'} tone={point.active ? 'success' : 'default'} />,
            <Actions onEdit={canManage ? () => setSalesPointForm({ open: true, item: point }) : undefined} />
          ])}
        />
      </Stack>
    </CardContent></Card>}
    {settingsSection === 'categories' && <Card><CardContent>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
          <Box>
            <Typography variant="h5" fontWeight={900}>Categorias de productos</Typography>
            <Typography color="text.secondary" fontSize={14}>Categorías usadas al crear productos y definir cómo se cotizan.</Typography>
          </Box>
          {canManage && <Button variant="contained" startIcon={<Add />} onClick={() => setProductCategoryForm({ open: true })}>Nueva categoria</Button>}
        </Stack>
        <StatusBar loading={loadingProductCategories} error={productCategoriesError} />
        <EntityTable
          headers={['Categoria', 'Modo cotizacion', 'Descripcion', 'Estado', 'Acciones']}
          empty="No hay categorias registradas"
          rows={productCategories.map((category) => [
            <Typography fontWeight={800}>{category.name}</Typography>,
            category.quoteAsBundle ? <StatusChip label="Financiación conjunta" tone="warning" /> : <StatusChip label="Individual" tone="default" />,
            category.description || '-',
            <StatusChip label={category.active ? 'Activa' : 'Inactiva'} tone={category.active ? 'success' : 'default'} />,
            <Actions onEdit={canManage ? () => setProductCategoryForm({ open: true, item: category }) : undefined} />
          ])}
        />
      </Stack>
    </CardContent></Card>}

    {settingsSection === 'promotions' && <Card><CardContent>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
          <Box>
            <Typography variant="h5" fontWeight={900}>Promociones / planes tacticos</Typography>
            <Typography color="text.secondary" fontSize={14}>Descuentos automaticos por producto, marca, color, sede y vigencia.</Typography>
          </Box>
          {canManage && <Button variant="contained" startIcon={<Add />} onClick={() => setPromotionForm({ open: true })}>Nueva promocion</Button>}
        </Stack>
        <StatusBar loading={loadingPromotions} error={promotionsError} />
        <EntityTable
          headers={['Promocion', 'Descuento', 'Alcance', 'Vigencia', 'Estado', 'Acciones']}
          empty="No hay promociones registradas"
          rows={promotions.map((promotion) => [
            <Box><Typography fontWeight={800}>{promotion.name}</Typography><Typography color="text.secondary" fontSize={12}>{promotion.code}</Typography></Box>,
            promotion.discountType === 'Porcentaje' ? `${promotion.discountValue}%` : money(promotion.discountValue),
            [promotion.productName, promotion.brand, promotion.color, promotion.salesPointNames?.join(', ')].filter(Boolean).join(' / ') || 'General / todas las sedes',
            `${new Date(promotion.validFrom).toLocaleDateString()} - ${new Date(promotion.validUntil).toLocaleDateString()}`,
            <StatusChip label={promotion.active ? 'Activa' : 'Inactiva'} tone={promotion.active ? 'success' : 'default'} />,
            <Actions onEdit={canManage ? () => setPromotionForm({ open: true, item: promotion }) : undefined} />
          ])}
        />
      </Stack>
    </CardContent></Card>}
    {settingsSection === 'companies' && isAdmin && <Card><CardContent><Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" fontWeight={900}>Empresas</Typography>
        {isGlobalAdmin && <Button variant="contained" startIcon={<Add />} onClick={() => setCompanyForm({ open: true })}>Nueva empresa</Button>}
      </Stack>
      <StatusBar loading={loadingCompanies} error={companiesError} />
        <EntityTable
        headers={['Logos', 'Nombre', 'Subdominio', 'Dominio', 'Base inventario', 'Estado', 'Acciones']}
        empty="No hay empresas registradas"
        rows={companies.map((c) => [
          <Stack direction="row" spacing={1} alignItems="center">
            {c.logoDataUrl && <Box component="img" src={c.logoDataUrl} alt={`Logo motos ${c.name}`} title="Motos" sx={{ width: 64, height: 36, objectFit: 'contain' }} />}
            {c.applianceLogoDataUrl && <Box component="img" src={c.applianceLogoDataUrl} alt={`Logo electrodomésticos ${c.name}`} title="Electrodomésticos" sx={{ width: 64, height: 36, objectFit: 'contain' }} />}
            {!c.logoDataUrl && !c.applianceLogoDataUrl && <Typography color="text.secondary" fontSize={13}>Sin logo</Typography>}
          </Stack>,
          c.name,
          c.subdomain,
          c.customDomain,
          c.externalInventoryDatabaseName || 'Sin base',
          <StatusChip label={c.active ? 'Activa' : 'Inactiva'} tone={c.active ? 'success' : 'default'} />,
          <Actions onEdit={() => setCompanyForm({ open: true, item: c })} />
        ])}
      />
    </Stack></CardContent></Card>}
    {settingsSection === 'users' && isAdmin && <Card><CardContent><Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" fontWeight={900}>Usuarios</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => setUserForm({ open: true })}>Nuevo usuario</Button>
      </Stack>
      <StatusBar loading={loadingUsers} error={usersError} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField fullWidth label="Buscar usuario" placeholder="Nombre, usuario, correo o empresa"
          value={userSearch} onChange={(event) => setUserSearch(event.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
        <TextField select label="Rol" value={userRole} onChange={(event) => setUserRole(event.target.value)}
          sx={{ minWidth: { sm: 190 } }}>
          <MenuItem value="">Todos los roles</MenuItem>
          {[...new Set(users.flatMap((item) => item.roles))].sort().map((role) => <MenuItem key={role} value={role}>{role}</MenuItem>)}
        </TextField>
      </Stack>
      <Typography fontSize={13} color="text.secondary">{filteredUsers.length} {filteredUsers.length === 1 ? 'usuario encontrado' : 'usuarios encontrados'}</Typography>
      <EntityTable
        headers={['Nombre', 'Usuario', 'Email', 'Empresa', 'Roles', 'Acciones']}
        empty={userSearch || userRole ? 'No hay usuarios que coincidan con la búsqueda' : 'No hay usuarios registrados'}
        rows={visibleUsers.map((u) => [
          <Typography fontWeight={700} sx={{ wordBreak: 'normal', overflowWrap: 'normal' }}>{u.fullName}</Typography>,
          u.login,
          u.email,
          companies.find((c) => c.id === u.companyId)?.name ?? u.companyId,
          u.roles.join(', '),
          <Actions onEdit={() => setUserForm({ open: true, item: u })} />
        ])}
      />
      {userPageCount > 1 && <Stack direction="row" justifyContent="flex-end" alignItems="center" spacing={1}>
        <Button size="small" variant="outlined" disabled={userPage === 0} onClick={() => setUserPage((page) => page - 1)}>Anterior</Button>
        <Typography fontSize={13}>Página {userPage + 1} de {userPageCount}</Typography>
        <Button size="small" variant="outlined" disabled={userPage + 1 >= userPageCount} onClick={() => setUserPage((page) => page + 1)}>Siguiente</Button>
      </Stack>}
    </Stack></CardContent></Card>}
      </Stack>
    </Box>
    <Notice notice={notice} onClose={() => setNotice(undefined)} />
  </Stack>;
}

function SettingsFormSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <Paper component="section" aria-labelledby={id} variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, minWidth: 0 }}>
    <Stack spacing={1.75}>
      <Typography id={id} className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>{title}</Typography>
      {children}
    </Stack>
  </Paper>;
}

function CompanyDialog({ form, onClose, onSave }: DialogProps<Company, typeof emptyCompany>) {
  const initial = form.item ? {
    name: form.item.name,
    subdomain: form.item.subdomain,
    customDomain: form.item.customDomain ?? '',
    logoDataUrl: form.item.logoDataUrl ?? '',
    applianceLogoDataUrl: form.item.applianceLogoDataUrl ?? '',
    externalInventoryDatabaseName: form.item.externalInventoryDatabaseName ?? '',
    active: form.item.active
  } : emptyCompany;
  return <RecordFormPage title={form.item ? 'Editar empresa' : 'Nueva empresa'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'empresa-datos', label: 'Datos' }, { id: 'empresa-logos', label: 'Logos' }, { id: 'empresa-inventario', label: 'Inventario' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <SettingsFormSection id="empresa-datos" title="Datos de la empresa">
      <FieldGrid columns={2}>
      <TextField required label="Nombre" value={v.name} onChange={(e) => set({ name: e.target.value })} />
      <TextField required label="Subdominio" value={v.subdomain} onChange={(e) => set({ subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
      <TextField label="Dominio personalizado" value={v.customDomain} onChange={(e) => set({ customDomain: e.target.value })} />
      <TextField select label="Estado" value={String(v.active)} onChange={(e) => set({ active: e.target.value === 'true' })}><MenuItem value="true">Activa</MenuItem><MenuItem value="false">Inactiva</MenuItem></TextField>
      </FieldGrid>
      </SettingsFormSection>
      <SettingsFormSection id="empresa-logos" title="Logos para documentos">
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}><CompanyLogoPicker title="Logo de motos" helper="Cotizaciones y solicitudes de motos. También sirve como logo general si no se configura el otro." value={v.logoDataUrl} onChange={(logoDataUrl) => set({ logoDataUrl })} /></Grid>
        <Grid item xs={12} md={6}><CompanyLogoPicker title="Logo de electrodomésticos" helper="Cotizaciones y solicitudes de electrodomésticos." value={v.applianceLogoDataUrl} onChange={(applianceLogoDataUrl) => set({ applianceLogoDataUrl })} /></Grid>
      </Grid>
      </SettingsFormSection>
      <SettingsFormSection id="empresa-inventario" title="Inventario externo">
      <TextField
        label="Base de datos de inventario"
        value={v.externalInventoryDatabaseName}
        onChange={(e) => set({ externalInventoryDatabaseName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })}
        helperText="Base SQL de esta empresa donde existen dbo.Bodega y dbo.INVENTARIOCRM."
      />
      </SettingsFormSection>
    </Stack>}
  </RecordFormPage>;
}

function ProductCategoryDialog({ form, onClose, onSave }: DialogProps<ProductCategory, typeof emptyProductCategory>) {
  const initial = form.item ? {
    name: form.item.name,
    description: form.item.description ?? '',
    quoteAsBundle: form.item.quoteAsBundle,
    active: form.item.active
  } : emptyProductCategory;
  return <RecordFormPage title={form.item ? 'Editar categoría' : 'Nueva categoría'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'categoria-datos', label: 'Datos' }, { id: 'categoria-uso', label: 'Cotización' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <SettingsFormSection id="categoria-datos" title="Datos de la categoría">
      <TextField required label="Nombre" value={v.name} onChange={(e) => set({ name: e.target.value })} />
      <TextField label="Descripción" value={v.description} onChange={(e) => set({ description: e.target.value })} multiline minRows={2} />
      </SettingsFormSection>
      <SettingsFormSection id="categoria-uso" title="Uso en cotizaciones">
      <FormControlLabel
        control={<Checkbox checked={v.quoteAsBundle} onChange={(e) => set({ quoteAsBundle: e.target.checked })} />}
        label="Sumar los artículos de esta categoría en una sola financiación"
      />
      <TextField select label="Estado" value={String(v.active)} onChange={(e) => set({ active: e.target.value === 'true' })}>
        <MenuItem value="true">Activa</MenuItem>
        <MenuItem value="false">Inactiva</MenuItem>
      </TextField>
      </SettingsFormSection>
    </Stack>}
  </RecordFormPage>;
}

function QuoteChargeConceptDialog({ form, onClose, onSave }: DialogProps<QuoteChargeConcept, typeof emptyQuoteChargeConcept>) {
  const initial = form.item ? {
    name: form.item.name,
    code: form.item.code,
    calculationGroup: form.item.calculationGroup,
    defaultValueSource: form.item.defaultValueSource,
    defaultAmount: form.item.defaultAmount,
    order: form.item.order,
    active: form.item.active
  } : emptyQuoteChargeConcept;

  return <RecordFormPage title={form.item ? 'Editar concepto de cotización' : 'Nuevo concepto de cotización'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'concepto-datos', label: 'Datos' }, { id: 'concepto-calculo', label: 'Cálculo' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <SettingsFormSection id="concepto-datos" title="Identificación del concepto">
      <FieldGrid columns={2}>
      <TextField required label="Nombre visible" value={v.name} onChange={(e) => set({ name: e.target.value })} helperText="Ejemplo: Seguro, Matricula, Impuestos, Formulario, Traspaso." />
      <TextField required label="Codigo" value={v.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_ -]/g, '').replace(/\s+/g, '_') })} />
      </FieldGrid>
      </SettingsFormSection>
      <SettingsFormSection id="concepto-calculo" title="Cálculo y disponibilidad">
      <FieldGrid columns={2}>
        <TextField fullWidth select label="Grupo de calculo" value={v.calculationGroup} onChange={(e) => set({ calculationGroup: e.target.value })}>
          <MenuItem value="Seguro">Seguro</MenuItem>
          <MenuItem value="Gasto">Gasto / tramite</MenuItem>
        </TextField>
        <TextField fullWidth type="number" label="Orden" value={v.order} onChange={(e) => set({ order: Number(e.target.value) })} />
      </FieldGrid>
      <TextField select label="Valor sugerido" value={v.defaultValueSource} onChange={(e) => set({ defaultValueSource: e.target.value })}>
        <MenuItem value="Manual">Manual en cero</MenuItem>
        <MenuItem value="SoatProducto">SOAT del producto</MenuItem>
        <MenuItem value="MatriculaProducto">Matricula del producto</MenuItem>
        <MenuItem value="ImpuestosProducto">Impuestos del producto</MenuItem>
        <MenuItem value="ValorFijo">Valor fijo del concepto</MenuItem>
      </TextField>
      <CurrencyField label="Valor fijo" value={v.defaultAmount} onChange={amount => set({ defaultAmount: amount })} helperText="Solo se usa cuando el valor sugerido es Valor fijo." />
      <FormControlLabel control={<Checkbox checked={v.active} onChange={(e) => set({ active: e.target.checked })} />} label="Concepto activo" />
      <Alert severity="info">Los conceptos tipo Seguro se suman al seguro de la cotizacion. Los tipo Gasto se suman a gastos, matricula y tramites.</Alert>
      </SettingsFormSection>
    </Stack>}
  </RecordFormPage>;
}

function QuoteRateFactorField({ value, onChange, label = 'Factor mensual (%)' }: { value: string; onChange: (value: string) => void; label?: string }) {
  const invalid = value.trim() !== '' && parseQuoteRateFactor(value) === undefined;
  return <TextField fullWidth required label={label} value={value} onChange={(e) => onChange(e.target.value)}
    slotProps={{ htmlInput: { inputMode: 'decimal' } }} error={invalid} helperText={invalid ? quoteRateFactorError : quoteRateFactorHint} />;
}

function SalesPointDialog({ form, onClose, onSave }: DialogProps<SalesPoint, typeof emptySalesPoint>) {
  const [warehouseOptions, setWarehouseOptions] = useState<ExternalInventoryWarehouse[]>([]);
  const [warehouseLoading, setWarehouseLoading] = useState(false);
  const [warehouseError, setWarehouseError] = useState('');
  const initial = form.item ? {
    name: form.item.name,
    code: form.item.code,
    city: form.item.city,
    address: form.item.address ?? '',
    phone: form.item.phone ?? '',
    mainBrand: form.item.mainBrand,
    brandLogoDataUrl: form.item.brandLogoDataUrl ?? '',
    factorMonthlyRate: form.item.factorMonthlyRate,
    maxTermMonths: form.item.maxTermMonths,
    quoteValidityDays: form.item.quoteValidityDays,
    deliveryMode: form.item.deliveryMode,
    soatDays: form.item.soatDays,
    registrationDays: form.item.registrationDays,
    soatProvider: form.item.soatProvider ?? '',
    registrationAgent: form.item.registrationAgent ?? '',
    commercialTerms: form.item.commercialTerms ?? '',
    externalInventoryWarehouseCodes: form.item.externalInventoryWarehouseCodes ?? '',
    rates: form.item.rates?.length
      ? form.item.rates.map((rate) => ({ id: rate.id, name: rate.name, factorMonthlyRate: formatQuoteRateFactor(rate.factorMonthlyRate), maxTermMonths: rate.maxTermMonths, active: rate.active }))
      : [{ id: '', name: 'Tasa general', factorMonthlyRate: formatQuoteRateFactor(form.item.factorMonthlyRate), maxTermMonths: form.item.maxTermMonths, active: true }],
    active: form.item.active
  } : emptySalesPoint;

  useEffect(() => {
    if (!form.open) {
      setWarehouseOptions([]);
      setWarehouseError('');
      setWarehouseLoading(false);
    }
  }, [form.open]);

  return <RecordFormPage title={form.item ? 'Editar sede' : 'Nueva sede'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'sede-datos', label: 'Datos' }, { id: 'sede-tasas', label: 'Tasas' }, { id: 'sede-entrega', label: 'Entrega' }, { id: 'sede-inventario', label: 'Inventario' }]}>
    {(v, set) => {
      const selectedWarehouseCodes = parseDelimitedCodes(v.externalInventoryWarehouseCodes);
      const rates = v.rates?.length ? v.rates : [emptySalesPointRate];
      const updateRate = (index: number, patch: Partial<typeof emptySalesPointRate>) => {
        set({ rates: rates.map((rate, rateIndex) => rateIndex === index ? { ...rate, ...patch } : rate) });
      };
      const loadWarehouses = async () => {
        setWarehouseLoading(true);
        setWarehouseError('');
        try {
          const { data } = await api.get<ExternalInventoryWarehouse[]>('/api/external-inventory/warehouse-catalog');
          setWarehouseOptions(data);
          if (!data.length) {
            setWarehouseError('No se encontraron bodegas en la tabla Bodega.');
          }
        } catch (err) {
          setWarehouseOptions([]);
          setWarehouseError(apiError(err));
        } finally {
          setWarehouseLoading(false);
        }
      };
      const toggleWarehouse = (code: string) => {
        const normalized = code.trim().toUpperCase();
        const next = selectedWarehouseCodes.includes(normalized)
          ? selectedWarehouseCodes.filter((item) => item !== normalized)
          : [...selectedWarehouseCodes, normalized];
        set({ externalInventoryWarehouseCodes: next.join(',') });
      };

      return <Stack spacing={2.5}>
      <SettingsFormSection id="sede-datos" title="Datos de la sede">
      <CompanyLogoPicker title="Logo de marca" helper="PNG, JPG o WebP. Se usara luego en cotizaciones y documentos por sede." value={v.brandLogoDataUrl} onChange={(brandLogoDataUrl) => set({ brandLogoDataUrl })} />
      <Grid container spacing={1.5}>
        <Grid item xs={12} md={6}><TextField fullWidth required label="Nombre de la sede" value={v.name} onChange={(e) => set({ name: e.target.value })} /></Grid>
        <Grid item xs={12} md={3}><TextField fullWidth required label="Codigo" value={v.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} /></Grid>
        <Grid item xs={12} md={3}><TextField fullWidth required label="Ciudad" value={v.city} onChange={(e) => set({ city: e.target.value })} /></Grid>
        <Grid item xs={12} md={8}><TextField fullWidth label="Direccion" value={v.address} onChange={(e) => set({ address: e.target.value })} /></Grid>
        <Grid item xs={12} md={4}><TextField fullWidth label="Telefono" value={v.phone} onChange={(e) => set({ phone: e.target.value })} /></Grid>
      </Grid>
      <Grid container spacing={1.5}>
        <Grid item xs={12}><TextField fullWidth required label="Marca principal" value={v.mainBrand} onChange={(e) => set({ mainBrand: e.target.value })} /></Grid>
      </Grid>
      <FormControlLabel control={<Checkbox checked={v.active} onChange={(e) => set({ active: e.target.checked })} />} label="Sede activa" />
      </SettingsFormSection>
      <SettingsFormSection id="sede-tasas" title="Tasas disponibles en esta sede">
        <Stack spacing={1.25}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
            <Typography variant="body2" color="text.secondary">El asesor elige la tasa por nombre. Su factor mensual se aplica a las nuevas cotizaciones que la seleccionen; las guardadas conservan sus valores.</Typography>
            <Button type="button" variant="outlined" startIcon={<Add />} onClick={() => set({ rates: [...rates, { ...emptySalesPointRate, id: '', name: '' }] })}>Agregar tasa</Button>
          </Stack>
          {rates.map((rate, index) => <Box key={index} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(160px, 1fr) minmax(112px, 150px) minmax(105px, 150px) 100px 44px' }, gap: 1, alignItems: 'center', p: 1.25, border: `1px solid ${uiBorder}`, borderRadius: 2, bgcolor: uiSoft }}>
            <TextField required label="Nombre de la tasa" value={rate.name} onChange={(e) => updateRate(index, { name: e.target.value })} />
            <QuoteRateFactorField value={rate.factorMonthlyRate} onChange={(factorMonthlyRate) => updateRate(index, { factorMonthlyRate })} />
            <TextField required type="number" label="Plazo maximo" value={rate.maxTermMonths} onChange={(e) => updateRate(index, { maxTermMonths: Number(e.target.value) })} />
            <FormControlLabel control={<Checkbox checked={rate.active} onChange={(e) => updateRate(index, { active: e.target.checked })} />} label="Activa" />
            <IconButton color="error" aria-label={`Eliminar tasa ${rate.name || index + 1}`} disabled={rates.length === 1} onClick={() => set({ rates: rates.filter((_, rateIndex) => rateIndex !== index) })}><Delete fontSize="small" /></IconButton>
          </Box>)}
        </Stack>
      </SettingsFormSection>
      <SettingsFormSection id="sede-entrega" title="Entrega y condiciones comerciales">
      <Grid container spacing={1.5}>
        <Grid item xs={12} md={4}>
          <TextField fullWidth select label="Modalidad de entrega" value={v.deliveryMode} onChange={(e) => set({ deliveryMode: e.target.value })}>
            <MenuItem value="ConSoat">Entrega con SOAT</MenuItem>
            <MenuItem value="Completa">Entrega completa</MenuItem>
          </TextField>
        </Grid>
        <Grid item xs={12} md={4}><TextField fullWidth required type="number" label="Vigencia cotizacion" value={v.quoteValidityDays} onChange={(e) => set({ quoteValidityDays: Number(e.target.value) })} /></Grid>
        <Grid item xs={12} md={2}><TextField fullWidth required type="number" label="Dias SOAT" value={v.soatDays} onChange={(e) => set({ soatDays: Number(e.target.value) })} /></Grid>
        <Grid item xs={12} md={2}><TextField fullWidth required type="number" label="Dias matricula" value={v.registrationDays} onChange={(e) => set({ registrationDays: Number(e.target.value) })} /></Grid>
        <Grid item xs={12} md={6}><TextField fullWidth label="Proveedor SOAT" value={v.soatProvider} onChange={(e) => set({ soatProvider: e.target.value })} /></Grid>
        <Grid item xs={12} md={6}><TextField fullWidth label="Tramitador matricula" value={v.registrationAgent} onChange={(e) => set({ registrationAgent: e.target.value })} /></Grid>
        <Grid item xs={12}><TextField fullWidth multiline minRows={2} label="Condiciones comerciales para cotizacion" value={v.commercialTerms} onChange={(e) => set({ commercialTerms: e.target.value })} /></Grid>
      </Grid>
      </SettingsFormSection>
      <SettingsFormSection id="sede-inventario" title="Inventario externo de esta sede">
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              Las bodegas se cargan desde la base de inventario configurada en la empresa.
            </Typography>
            <Button type="button" variant="outlined" disabled={warehouseLoading} onClick={() => void loadWarehouses()}>
              {warehouseLoading ? 'Cargando...' : 'Cargar bodegas'}
            </Button>
          </Stack>
          {warehouseLoading && <LinearProgress />}
          {warehouseError && <Alert severity="warning">{warehouseError}</Alert>}
          {!!warehouseOptions.length && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 0.75, maxHeight: 220, overflow: 'auto' }}>
            {warehouseOptions.map((warehouse) => {
              const code = warehouse.code.trim().toUpperCase();
              return <FormControlLabel
                key={code}
                control={<Checkbox checked={selectedWarehouseCodes.includes(code)} onChange={() => toggleWarehouse(code)} />}
                label={<Box>
                  <Typography fontWeight={800} fontSize={13}>{code}</Typography>
                  <Typography variant="caption" color="text.secondary">{warehouse.name || 'Sin nombre'}</Typography>
                </Box>}
              />;
            })}
          </Box>}
          <TextField
            label="Bodegas de inventario permitidas"
            value={v.externalInventoryWarehouseCodes}
            onChange={(e) => set({ externalInventoryWarehouseCodes: e.target.value })}
            helperText="Se llena al seleccionar bodegas. Tambien puede editarlo manualmente separando codigos con coma."
          />
        </Stack>
      </SettingsFormSection>
    </Stack>;
    }}
  </RecordFormPage>;
}

function CompanyLogoPicker({ value, onChange, title = 'Logo de la empresa', helper = 'PNG, JPG o WebP. Se ajusta automaticamente a 320 x 160 px.' }: { value?: string; onChange: (value: string) => void; title?: string; helper?: string }) {
  const [error, setError] = useState('');
  const handleLogo = async (file?: File) => {
    if (!file) return;
    try {
      setError('');
      onChange(await normalizeCompanyLogo(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar el logo.');
    }
  };

  return <Stack spacing={1}>
    <Typography variant="subtitle2" fontWeight={900} color="primary">{title}</Typography>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'stretch', sm: 'center' }}>
      <Box sx={{
        width: 160,
        height: 80,
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}>
        {value ? <Box component="img" src={value} alt="Logo de empresa" sx={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <Typography color="text.secondary" fontSize={13}>320 x 160 px</Typography>}
      </Box>
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button variant="outlined" component="label" startIcon={<UploadFile />}>
            Cargar logo
            <input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleLogo(e.target.files?.[0])} />
          </Button>
          {value && <Button color="inherit" onClick={() => onChange('')}>Quitar</Button>}
        </Stack>
        <Typography variant="caption" color="text.secondary">{helper}</Typography>
      </Stack>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
  </Stack>;
}


function PromotionDialog({ form, products, salesPoints, onClose, onSave }: DialogProps<Promotion, typeof emptyPromotion> & { products: Product[]; salesPoints: SalesPoint[] }) {
  const initial = form.item ? {
    name: form.item.name,
    code: form.item.code,
    discountType: form.item.discountType,
    discountValue: form.item.discountValue,
    productId: form.item.productId ?? '',
    brand: form.item.brand ?? '',
    color: form.item.color ?? '',
    salesPointIds: form.item.salesPointIds ?? (form.item.salesPointId ? [form.item.salesPointId] : []),
    validFrom: form.item.validFrom?.slice(0, 10) ?? today,
    validUntil: form.item.validUntil?.slice(0, 10) ?? today,
    active: form.item.active
  } : emptyPromotion;

  return <RecordFormPage title={form.item ? 'Editar promoción' : 'Nueva promoción'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'promocion-datos', label: 'Descuento' }, { id: 'promocion-alcance', label: 'Alcance' }, { id: 'promocion-vigencia', label: 'Vigencia' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <SettingsFormSection id="promocion-datos" title="Datos y descuento de la promoción">
      <FieldGrid columns={2}>
        <TextField fullWidth required label="Nombre" value={v.name} onChange={(e) => set({ name: e.target.value })} />
        <TextField fullWidth required label="Codigo" value={v.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_ -]/g, '').replace(/\s+/g, '_') })} />
      </FieldGrid>
      <FieldGrid columns={3}>
        <TextField fullWidth select label="Tipo descuento" value={v.discountType} onChange={(e) => set({ discountType: e.target.value })}>
          <MenuItem value="Valor">Valor fijo</MenuItem>
          <MenuItem value="Porcentaje">Porcentaje</MenuItem>
        </TextField>
        {v.discountType === 'Porcentaje'
          ? <TextField fullWidth required type="number" label="Porcentaje" value={v.discountValue} onChange={e => set({ discountValue: Number(e.target.value) })} />
          : <CurrencyField required label="Valor descuento" value={v.discountValue} onChange={discountValue => set({ discountValue })} />}
        <FormControlLabel control={<Checkbox checked={v.active} onChange={(e) => set({ active: e.target.checked })} />} label="Promocion activa" />
      </FieldGrid>
      </SettingsFormSection>
      <SettingsFormSection id="promocion-alcance" title="Alcance">
      <FieldGrid columns={2}>
        <TextField fullWidth select label="Producto especifico" value={v.productId} onChange={(e) => set({ productId: e.target.value })}>
          <MenuItem value="">Cualquier producto</MenuItem>
          {products.map((product) => <MenuItem key={product.id} value={product.id}>{productName(product)} - {money(product.price)}</MenuItem>)}
        </TextField>
        <Autocomplete
          multiple
          options={salesPoints}
          value={salesPoints.filter((point) => v.salesPointIds.includes(point.id))}
          getOptionLabel={(point) => `${point.name} - ${point.city}`}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, selected) => set({ salesPointIds: selected.map((point) => point.id) })}
          renderInput={(params) => <TextField {...params} label="Sedes" helperText="Sin seleccion aplica en todas las sedes." />}
        />
      </FieldGrid>
      <FieldGrid columns={2}>
        <TextField fullWidth label="Marca" value={v.brand} onChange={(e) => set({ brand: e.target.value })} helperText="Opcional. Si se llena, solo aplica a esa marca." />
        <TextField fullWidth label="Color" value={v.color} onChange={(e) => set({ color: e.target.value })} helperText="Opcional. Si se llena, solo aplica a ese color." />
      </FieldGrid>
      </SettingsFormSection>
      <SettingsFormSection id="promocion-vigencia" title="Vigencia">
      <FieldGrid columns={2}>
        <TextField fullWidth required type="date" label="Desde" value={v.validFrom} onChange={(e) => set({ validFrom: e.target.value })} InputLabelProps={{ shrink: true }} />
        <TextField fullWidth required type="date" label="Hasta" value={v.validUntil} onChange={(e) => set({ validUntil: e.target.value })} InputLabelProps={{ shrink: true }} />
      </FieldGrid>
      <Alert severity="info">La cotizacion aplicara automaticamente la promocion vigente mas especifica para producto, marca, color y sede.</Alert>
      </SettingsFormSection>
    </Stack>}
  </RecordFormPage>;
}

function UserDialog({ form, companies, salesPoints, defaultCompanyId, onClose, onSave }: DialogProps<User, typeof emptyUser> & { companies: Company[]; salesPoints: SalesPoint[]; defaultCompanyId?: string }) {
  const initialCompanyId = defaultCompanyId && companies.some((company) => company.id === defaultCompanyId) ? defaultCompanyId : companies[0]?.id ?? '';
  const initial = form.item ? {
    fullName: form.item.fullName,
    login: form.item.login,
    email: form.item.email,
    password: '',
    companyId: form.item.companyId,
    salesPointId: form.item.salesPointId ?? '',
    roles: form.item.roles.length ? form.item.roles : ['Vendedor'],
    supervisedSalesPointIds: form.item.supervisedSalesPointIds ?? []
  } : { ...emptyUser, companyId: initialCompanyId, salesPointId: salesPoints[0]?.id ?? '', supervisedSalesPointIds: [] as string[] };
  return <RecordFormPage title={form.item ? 'Editar usuario' : 'Nuevo usuario'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'usuario-cuenta', label: 'Cuenta' }, { id: 'usuario-permisos', label: 'Permisos' }]}>
    {(v, set) => {
      const currentSalesPoints = salesPoints;
      const selectedRole = v.roles[0] ?? 'Vendedor';
      const isAdministrator = selectedRole === 'Administrador';
      const isSupervisor = selectedRole === 'Supervisor';
      const defaultSalesPointId = currentSalesPoints[0]?.id ?? '';
      return <Stack spacing={2.5}>
      <SettingsFormSection id="usuario-cuenta" title="Datos de la cuenta">
      <FieldGrid columns={2}>
      <TextField required label="Nombre completo" value={v.fullName} onChange={(e) => set({ fullName: e.target.value })} />
      <TextField required label="Usuario / Login" value={v.login} onChange={(e) => set({ login: e.target.value.toLowerCase().replace(/\s/g, '').slice(0, 80) })} helperText="Este es el usuario con el que ingresa al sistema." />
      <TextField required label="Email" value={v.email} onChange={(e) => set({ email: e.target.value })} />
      <TextField disabled label="Contraseña de acceso" type="password" value="********" autoComplete="off"
        helperText={form.item?.email.trim().toLowerCase() === 'admin@demo.com'
          ? 'El superusuario conserva su contraseña actual.'
          : 'La contraseña está definida por el sistema y se mantiene al guardar.'} />
      </FieldGrid>
      </SettingsFormSection>
      <SettingsFormSection id="usuario-permisos" title="Empresa, rol y sedes">
      <TextField required select label="Empresa" value={v.companyId} onChange={(e) => set({ companyId: e.target.value, salesPointId: selectedRole === 'Vendedor' ? defaultSalesPointId : '' })}>{companies.map((c) => <MenuItem key={c.id} value={c.id}>{c.name} ({c.subdomain})</MenuItem>)}</TextField>
      <TextField select label="Rol" value={selectedRole} onChange={(e) => {
        const role = e.target.value;
        set({
          roles: [role],
          salesPointId: role === 'Vendedor' ? (v.salesPointId || defaultSalesPointId) : '',
          supervisedSalesPointIds: role === 'Supervisor' ? v.supervisedSalesPointIds : []
        });
      }}>{['Administrador', 'Supervisor', 'Aprobador de créditos', 'Vendedor'].map((role) => <MenuItem key={role} value={role}>{role}</MenuItem>)}</TextField>
      {isAdministrator && <Alert severity="info">Este usuario tiene acceso a todas las sedes de la empresa.</Alert>}
      {selectedRole === 'Aprobador de créditos' && <Alert severity="info">Gestiona solicitudes de todas las sedes, realiza el estudio y aprueba o niega créditos. No administra la configuración ni la entrega.</Alert>}
      {selectedRole === 'Vendedor' && <TextField required select label="Sede principal" value={v.salesPointId} onChange={(e) => set({ salesPointId: e.target.value })} helperText="Se usara en cotizaciones, reportes y tramites por sede.">
        {currentSalesPoints.length === 0 && <MenuItem value="">Cree una sede antes de crear vendedores.</MenuItem>}
        {currentSalesPoints.map((point) => <MenuItem key={point.id} value={point.id}>{point.name} - {point.city}</MenuItem>)}
      </TextField>}
      {isSupervisor && <TextField
        required
        select
        label="Sedes a supervisar"
        value={v.supervisedSalesPointIds}
        onChange={(e) => {
          const value = e.target.value;
          set({ supervisedSalesPointIds: Array.isArray(value) ? value : String(value).split(',').filter(Boolean) });
        }}
        helperText="Seleccione una o varias sedes que este supervisor podra controlar."
        SelectProps={{
          multiple: true,
          renderValue: (selected) => {
            const selectedIds = selected as string[];
            return selectedIds
              .map((id) => currentSalesPoints.find((point) => point.id === id)?.name)
              .filter(Boolean)
              .join(', ');
          }
        }}
      >
        {currentSalesPoints.length === 0 && <MenuItem value="" disabled>Cree sedes antes de crear supervisores.</MenuItem>}
        {currentSalesPoints.map((point) => <MenuItem key={point.id} value={point.id}>
          <Checkbox checked={v.supervisedSalesPointIds.includes(point.id)} />
          <Typography>{point.name} - {point.city}</Typography>
        </MenuItem>)}
      </TextField>}
      </SettingsFormSection>
    </Stack>;
    }}
  </RecordFormPage>;
}

function FinancialSettingsDialog({ form, onClose, onSave }: DialogProps<FinancialSettings, typeof emptyFinancialSettings>) {
  const initial = form.item ? {
    minimumWage: form.item.minimumWage,
    consumerAnnualRate: form.item.consumerAnnualRate,
    lowAmountAnnualRate: form.item.lowAmountAnnualRate,
    factorMonthlyRate: formatQuoteRateFactor(form.item.factorMonthlyRate),
    maxTermMonths: form.item.maxTermMonths,
    paymentRounding: form.item.paymentRounding,
    useMontelibanoTable: form.item.useMontelibanoTable,
    active: form.item.active
  } : emptyFinancialSettings;

  return <RecordFormPage title="Configuración financiera" open={form.open} initial={initial} onClose={onClose} onSave={onSave} backLabel="Volver a configuración"
    sections={[{ id: 'finanzas-reglas', label: 'Reglas' }, { id: 'finanzas-tasas', label: 'Tasas y plazos' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <SettingsFormSection id="finanzas-reglas" title="Reglas financieras">
      <FormControlLabel control={<Checkbox checked={v.active} onChange={(e) => set({ active: e.target.checked })} />} label="Configuracion activa" />
      <FormControlLabel control={<Checkbox checked={v.useMontelibanoTable} onChange={(e) => set({ useMontelibanoTable: e.target.checked })} />} label="Usar tabla financiera en cotizaciones" />
      <CurrencyField required label="Salario minimo vigente" value={v.minimumWage} onChange={amount => set({ minimumWage: amount })} />
      </SettingsFormSection>
      <SettingsFormSection id="finanzas-tasas" title="Tasas, plazos y redondeo">
      <Grid container spacing={1.5}>
        <Grid item xs={12} sm={6}><TextField fullWidth required label="Tasa consumo EA (%)" type="number" value={v.consumerAnnualRate} onChange={(e) => set({ consumerAnnualRate: Number(e.target.value) })} /></Grid>
        <Grid item xs={12} sm={6}><TextField fullWidth required label="Tasa bajo monto EA (%)" type="number" value={v.lowAmountAnnualRate} onChange={(e) => set({ lowAmountAnnualRate: Number(e.target.value) })} /></Grid>
      </Grid>
      <Grid container spacing={1.5}>
        <Grid item xs={12} sm={4}><QuoteRateFactorField label="Factor mensual de respaldo (%)" value={v.factorMonthlyRate} onChange={(factorMonthlyRate) => set({ factorMonthlyRate })} /></Grid>
        <Grid item xs={12} sm={4}><TextField fullWidth required label="Plazo maximo" type="number" value={v.maxTermMonths} onChange={(e) => set({ maxTermMonths: Number(e.target.value) })} /></Grid>
        <Grid item xs={12} sm={4}><CurrencyField fullWidth label="Redondeo cuota" value={v.paymentRounding} onChange={amount => set({ paymentRounding: amount })} /></Grid>
      </Grid>
      <Typography variant="caption" color="text.secondary">La tasa elegida en la sede tiene prioridad sobre el factor de respaldo. El factor mensual y la tasa efectiva anual son parámetros distintos.</Typography>
      </SettingsFormSection>
    </Stack>}
  </RecordFormPage>;
}

function RecordFormUnavailable({ title, loading, error, onBack }: { title: string; loading?: boolean; error?: string; onBack: () => void }) {
  return <Stack spacing={2}>
    <Header title={title} secondaryAction={{ label: 'Volver', onClick: onBack }} />
    {loading ? <LinearProgress aria-label="Cargando registro" /> : <Alert severity={error ? 'error' : 'warning'}>{error || 'Este registro no está disponible.'}</Alert>}
  </Stack>;
}

const customerSections = [
  { id: 'customer-identity', label: 'Identificación' },
  { id: 'customer-personal', label: 'Datos personales' },
  { id: 'customer-contact', label: 'Contacto' },
  { id: 'customer-commercial', label: 'Gestión comercial' }
] as const;

function CustomerEditor({ form, onClose, onSave }: DialogProps<Customer, typeof emptyCustomer>) {
  const initial = form.item ? {
    identificationType: form.item.identificationType ?? 1,
    identificationNumber: form.item.identificationNumber ?? '',
    firstNames: form.item.firstNames || form.item.name,
    lastNames: form.item.lastNames ?? '',
    firstName: form.item.firstName || (form.item.firstNames || form.item.name).split(' ')[0] || '',
    middleName: form.item.middleName ?? (form.item.firstNames || '').split(' ').slice(1).join(' '),
    lastName: form.item.lastName || (form.item.lastNames || '').split(' ')[0] || '',
    secondLastName: form.item.secondLastName ?? (form.item.lastNames || '').split(' ').slice(1).join(' '),
    companyName: form.item.companyName ?? '',
    email: form.item.email ?? '',
    phoneCountryCode: form.item.phoneCountryCode ?? '+57',
    phone: form.item.phone ?? '',
    address: form.item.address ?? '',
    city: form.item.city ?? '',
    birthDate: form.item.birthDate?.slice(0, 10) ?? '',
    occupation: form.item.occupation ?? '',
    status: form.item.status,
    tags: form.item.tags ?? '',
    notes: form.item.notes ?? ''
  } : emptyCustomer;
  return <RecordFormPage title={form.item ? 'Editar cliente' : 'Nuevo cliente'} open={form.open} initial={initial} onClose={onClose} onSave={onSave} sections={customerSections} backLabel="Volver a clientes" saveLabel="Guardar cliente">
    {(v, set) => <Stack spacing={2.5}>
      <RecordFormSection id="customer-identity" title="Identificación">
      <FieldGrid>
        <TextField fullWidth select label="Tipo de identificación" value={v.identificationType} onChange={(e) => set({ identificationType: Number(e.target.value) })}>{identificationOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}</TextField>
        <TextField fullWidth label="Número de identificación" value={v.identificationNumber} onChange={(e) => set({ identificationNumber: e.target.value })} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="customer-personal" title="Datos personales">
      <FieldGrid>
        <TextField fullWidth required label="Primer nombre" value={v.firstName} onChange={(e) => set({ firstName: e.target.value, firstNames: fullFirstNames(e.target.value, v.middleName) })} />
        <TextField fullWidth label="Segundo nombre" value={v.middleName} onChange={(e) => set({ middleName: e.target.value, firstNames: fullFirstNames(v.firstName, e.target.value) })} />
      </FieldGrid>
      <FieldGrid>
        <TextField fullWidth required label="Primer apellido" value={v.lastName} onChange={(e) => set({ lastName: e.target.value, lastNames: fullLastNames(e.target.value, v.secondLastName) })} />
        <TextField fullWidth label="Segundo apellido" value={v.secondLastName} onChange={(e) => set({ secondLastName: e.target.value, lastNames: fullLastNames(v.lastName, e.target.value) })} />
      </FieldGrid>
      <FieldGrid>
        <TextField fullWidth label="Fecha de nacimiento" type="date" value={v.birthDate} onChange={(e) => set({ birthDate: e.target.value })} InputLabelProps={{ shrink: true }} />
        <TextField fullWidth label="Ocupación" value={v.occupation} onChange={(e) => set({ occupation: e.target.value })} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="customer-contact" title="Contacto">
      <FieldGrid columns={3}>
        <TextField fullWidth label="Indicativo" value={v.phoneCountryCode} onChange={(e) => set({ phoneCountryCode: e.target.value })} />
        <TextField fullWidth label="Teléfono / WhatsApp" value={v.phone} onChange={(e) => set({ phone: e.target.value })} sx={{ gridColumn: { sm: 'span 2' } }} />
      </FieldGrid>
      <TextField label="Email" value={v.email} onChange={(e) => set({ email: e.target.value })} />
      <FieldGrid>
        <TextField fullWidth label="Dirección" value={v.address} onChange={(e) => set({ address: e.target.value })} />
        <TextField fullWidth label="Ciudad" value={v.city} onChange={(e) => set({ city: e.target.value })} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="customer-commercial" title="Gestión comercial">
      <TextField label="Empresa o razón comercial" value={v.companyName} onChange={(e) => set({ companyName: e.target.value })} />
      <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })}>{[1, 2, 3].map((x) => <MenuItem key={x} value={x}>{statusLabel(x)}</MenuItem>)}</TextField>
      <TextField label="Etiquetas" value={v.tags} onChange={(e) => set({ tags: e.target.value })} />
      <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={2} />
      </RecordFormSection>
    </Stack>}
  </RecordFormPage>;
}

const productSections = [
  { id: 'product-basics', label: 'Datos' },
  { id: 'product-technical', label: 'Ficha técnica' },
  { id: 'product-pricing', label: 'Precios y cargos' },
  { id: 'product-photos', label: 'Fotos' }
] as const;

function ProductEditor({ product, categories, salesPoints, onSave, onSaved }: {
  product?: Product; categories: ProductCategory[]; salesPoints: SalesPoint[];
  onSave: (payload: typeof emptyProduct) => Promise<Product>; onSaved: (product: Product) => void;
}) {
  const initial = product ? {
    name: product.name,
    category: product.category,
    brand: product.brand,
    model: product.model,
    line: product.line ?? '',
    version: product.version ?? '',
    reference: product.reference,
    description: product.description ?? '',
    engineCc: product.engineCc?.toString() ?? '',
    year: product.year?.toString() ?? '',
    color: product.color ?? '',
    price: product.price,
    soat: product.soat ?? 0,
    registrationFee: product.registrationFee ?? 0,
    taxes: product.taxes ?? 0,
    technicalSheet: product.technicalSheet ?? '',
    priceValidFrom: product.priceValidFrom?.slice(0, 10) ?? today,
    active: product.active,
    salesPointPrices: (product.salesPointPrices ?? []).map((price) => ({
      salesPointId: price.salesPointId,
      price: price.price,
      priceValidFrom: price.priceValidFrom?.slice(0, 10) ?? '',
      active: price.active
    }))
  } : { ...emptyProduct, category: categories[0]?.name ?? emptyProduct.category };
  const config: DraftPageConfig = {
    title: product ? 'Editar producto' : 'Nuevo producto',
    subtitle: product ? productName(product) : 'Registra los datos del producto y configura sus precios para cotizarlo.',
    sectionLabel: 'Secciones del producto', sections: productSections, fieldsetLabel: 'Datos del producto',
    saveLabel: 'Guardar producto', backLabel: 'Volver a productos', backTo: '/productos',
    unsavedLabel: product ? 'Sin cambios pendientes' : 'El producto no se ha guardado',
    discardTitle: '¿Salir sin guardar el producto?', discardDescription: 'Se perderán los cambios del formulario que aún no hayas guardado.'
  };
  return <QuoteDraftPage initial={initial} onSave={onSave} onSaved={onSaved} getError={apiError} config={config}>
    {(v, set) => {
      const usesSalesPointPrices = isApplianceCategoryName(v.category);
      const priceForSalesPoint = (salesPointId: string) => v.salesPointPrices.find((price) => price.salesPointId === salesPointId);
      const updateSalesPointPrice = (salesPointId: string, patch: Partial<{ price: number | ''; priceValidFrom: string; active: boolean }>) => {
        const current = priceForSalesPoint(salesPointId) ?? { salesPointId, price: '', priceValidFrom: '', active: true };
        const next = { ...current, ...patch };
        set({ salesPointPrices: [...v.salesPointPrices.filter((price) => price.salesPointId !== salesPointId), next] });
      };
      return <Stack spacing={2.5}>
      <Paper component="section" aria-labelledby="product-basics" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack spacing={1.75}>
      <Typography id="product-basics" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Datos comerciales</Typography>
      <FieldGrid columns={2}>
        <TextField fullWidth required label="Nombre del producto" value={v.name} onChange={(e) => set({ name: e.target.value })} />
        <TextField fullWidth required select label="Categoría" value={v.category} onChange={(e) => set({ category: e.target.value })}>
          {categories.map((category) => <MenuItem key={category.id} value={category.name}>{category.name}{category.quoteAsBundle ? ' - financiación conjunta' : ''}</MenuItem>)}
          {!categories.some((category) => category.name === v.category) && <MenuItem value={v.category}>{v.category || 'Sin categorías activas'}</MenuItem>}
        </TextField>
      </FieldGrid>
      <FieldGrid columns={3}>
        <TextField fullWidth label="Marca" value={v.brand} onChange={(e) => set({ brand: e.target.value })} />
        <TextField fullWidth label="Modelo" value={v.model} onChange={(e) => set({ model: e.target.value })} />
        <TextField fullWidth label="Línea" value={v.line} onChange={(e) => set({ line: e.target.value })} />
      </FieldGrid>
      <FieldGrid columns={3}>
        <TextField fullWidth label="Versión" value={v.version} onChange={(e) => set({ version: e.target.value })} />
        <TextField fullWidth required label="Referencia" value={v.reference} onChange={(e) => set({ reference: e.target.value })} />
        <TextField fullWidth label="Color" value={v.color} onChange={(e) => set({ color: e.target.value })} />
      </FieldGrid>
      <TextField label="Descripción comercial" value={v.description} onChange={(e) => set({ description: e.target.value })} multiline minRows={2} />
      <TextField select label="Estado" value={String(v.active)} onChange={(e) => set({ active: e.target.value === 'true' })}><MenuItem value="true">Activa</MenuItem><MenuItem value="false">Inactiva</MenuItem></TextField>
      </Stack>
      </Paper>
      <Paper component="section" aria-labelledby="product-technical" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack spacing={1.75}>
      <Typography id="product-technical" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Ficha técnica</Typography>
      <FieldGrid columns={2}>
        <TextField fullWidth label="Cilindraje" type="number" value={v.engineCc} onChange={(e) => set({ engineCc: e.target.value })} />
        <TextField fullWidth label="Año" type="number" value={v.year} onChange={(e) => set({ year: e.target.value })} />
      </FieldGrid>
      <TextField label="Ficha técnica estructurada" value={v.technicalSheet} onChange={(e) => set({ technicalSheet: e.target.value })} multiline minRows={3} placeholder="Ej: Motor: 125 cc&#10;Transmisión: 5 velocidades&#10;Freno delantero: Disco" />
      </Stack>
      </Paper>
      <Paper component="section" aria-labelledby="product-pricing" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack spacing={1.75}>
      <Typography id="product-pricing" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Precios y cargos</Typography>
      <FieldGrid columns={3}>
        <CurrencyField fullWidth required={!product?.erpArticleId} label="Precio base" value={v.price}
          helperText={product?.erpArticleId ? 'El precio sugerido al cotizar se consulta en el ERP.' : undefined}
          onChange={amount => set({ price: amount })} />
        <TextField fullWidth label="Vigente desde" type="date" value={v.priceValidFrom} onChange={(e) => set({ priceValidFrom: e.target.value })} InputLabelProps={{ shrink: true }} />
      </FieldGrid>
      <FieldGrid columns={3}>
        <CurrencyField fullWidth label="SOAT" value={v.soat} onChange={amount => set({ soat: amount })} />
        <CurrencyField fullWidth label="Matrícula" value={v.registrationFee} onChange={amount => set({ registrationFee: amount })} />
        <CurrencyField fullWidth label="Impuestos" value={v.taxes} onChange={amount => set({ taxes: amount })} />
      </FieldGrid>
      {usesSalesPointPrices && <Paper variant="outlined" sx={{ p: 2, bgcolor: uiSoft }}>
        <Stack spacing={1.5}>
          <Box>
            <SectionTitle title="Precios por sede" />
            <Typography variant="body2" color="text.secondary">Si una sede no tiene precio propio, se usará el precio base.</Typography>
          </Box>
          {!salesPoints.length && <Alert severity="info">Cree o active sedes en Configuracion para asignar precios por punto de venta.</Alert>}
          {salesPoints.map((point) => {
            const pointPrice = priceForSalesPoint(point.id);
            return <Box key={point.id} sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(150px, 170px) minmax(175px, 190px)' },
              gap: 1.25,
              alignItems: 'start',
              p: 1.25,
              border: `1px solid ${uiBorder}`,
              borderRadius: 2,
              bgcolor: '#fff'
            }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={800}>{point.name}</Typography>
                <Typography variant="caption" color="text.secondary">{point.city}</Typography>
                <FormControlLabel
                  sx={{ mt: .25, '& .MuiFormControlLabel-label': { fontSize: 12 } }}
                  control={<Checkbox size="small" checked={pointPrice?.active ?? true} onChange={(e) => updateSalesPointPrice(point.id, { active: e.target.checked })} />}
                  label="Activo"
                />
              </Box>
              <CurrencyField size="small" label="Precio sede" value={Number(pointPrice?.price) || 0} onChange={price => updateSalesPointPrice(point.id, { price: price || '' })} />
              <TextField fullWidth size="small" label="Vigente desde" type="date" value={pointPrice?.priceValidFrom ?? ''} onChange={(e) => updateSalesPointPrice(point.id, { priceValidFrom: e.target.value })} InputLabelProps={{ shrink: true }} />
            </Box>;
          })}
        </Stack>
      </Paper>}
      </Stack>
      </Paper>
      <Paper component="section" aria-labelledby="product-photos" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
        <Stack spacing={1.75}>
          <Typography id="product-photos" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Fotos del producto</Typography>
          {product ? <ProductPhotosManager product={product} /> : <Alert severity="info">Guarda el producto primero. Luego podrás editarlo para adjuntar fotos y elegir la imagen principal del PDF.</Alert>}
        </Stack>
      </Paper>
    </Stack>;
    }}
  </QuoteDraftPage>;
}

function ProductPhotoThumb({ photo, size = 54 }: { photo?: ProductPhoto; size?: number }) {
  return <Box
    sx={{
      width: size,
      height: size,
      borderRadius: 1,
      overflow: 'hidden',
      bgcolor: '#e2e8f0',
      border: '1px solid #d8e0e8',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flex: '0 0 auto'
    }}
  >
    {photo
      ? <Box component="img" src={photo.dataUrl} alt={photo.fileName} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      : <Inventory2 fontSize="small" color="disabled" />}
  </Box>;
}

function CommercialInventoryDialog({ form, products, salesPoints, onClose, onSave }: DialogProps<CommercialInventory, typeof emptyCommercialInventory> & { products: Product[]; salesPoints: SalesPoint[] }) {
  const initial = form.item ? {
    productId: form.item.productId,
    salesPointId: form.item.salesPointId,
    vin: form.item.vin ?? '',
    chassisNumber: form.item.chassisNumber ?? '',
    engineNumber: form.item.engineNumber ?? '',
    plate: form.item.plate ?? '',
    color: form.item.color ?? '',
    isUsed: form.item.isUsed,
    mileage: form.item.mileage?.toString() ?? '',
    status: form.item.status === 2 ? 1 : form.item.status,
    notes: form.item.notes ?? ''
  } : { ...emptyCommercialInventory, productId: products[0]?.id ?? '', salesPointId: salesPoints[0]?.id ?? '' };

  return <RecordFormPage open={form.open} title={form.item ? 'Editar unidad de inventario' : 'Nueva unidad de inventario'} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'inventory-data', label: 'Datos' }, { id: 'inventory-serials', label: 'Seriales' }, { id: 'inventory-condition', label: 'Condición' }]}>
    {(v, set) => <>
      <RecordFormSection id="inventory-data" title="Datos de inventario">
      <FieldGrid>
        <TextField select required label="Producto" value={v.productId} onChange={(e) => set({ productId: e.target.value })}>
          {products.map((x) => <MenuItem key={x.id} value={x.id}>{productName(x)}</MenuItem>)}
        </TextField>
        <TextField select required label="Sede" value={v.salesPointId} onChange={(e) => set({ salesPointId: e.target.value })}>
          {salesPoints.map((x) => <MenuItem key={x.id} value={x.id}>{x.name} - {x.city}</MenuItem>)}
        </TextField>
        <TextField label="Color" value={v.color} onChange={(e) => set({ color: e.target.value })} />
        <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })}>
          {[1, 3, 4, 5].map((x) => <MenuItem key={x} value={x}>{inventoryStatus(x)}</MenuItem>)}
        </TextField>
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="inventory-serials" title="Identificación de la unidad">
      <FieldGrid>
        <TextField label="VIN" value={v.vin} onChange={(e) => set({ vin: e.target.value })} />
        <TextField label="Numero chasis" value={v.chassisNumber} onChange={(e) => set({ chassisNumber: e.target.value })} />
        <TextField label="Numero motor" value={v.engineNumber} onChange={(e) => set({ engineNumber: e.target.value })} />
        <TextField label="Placa" value={v.plate} onChange={(e) => set({ plate: e.target.value.toUpperCase() })} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="inventory-condition" title="Condición y observaciones">
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <FormControlLabel control={<Checkbox checked={v.isUsed} onChange={(e) => set({ isUsed: e.target.checked, status: e.target.checked && v.status === 1 ? 4 : v.status })} />} label="Moto usada" />
        <TextField type="number" label="Kilometraje" value={v.mileage} onChange={(e) => set({ mileage: e.target.value })} sx={{ width: { xs: '100%', sm: 220 } }} />
      </Stack>
      <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={2} />
      </RecordFormSection>
    </>}
  </RecordFormPage>;
}

function InventoryReservationDialog({ form, customers, quotes, applications, onClose, onSave }: DialogProps<CommercialInventory, typeof emptyInventoryReservation> & { customers: Customer[]; quotes: Quote[]; applications: CreditApplication[] }) {
  const initial = emptyInventoryReservation;
  const quoteOptions = quotes.filter((x) => !form.item || x.productId === form.item.productId || (x.items ?? []).some((item) => item.productId === form.item?.productId));
  const applicationOptions = applications.filter((x) => !form.item || x.productId === form.item.productId);

  return <FormDialog open={form.open} title={`Separar ${form.item?.productName ?? 'unidad'}`} initial={initial} onClose={onClose} onSave={onSave} maxWidth="sm">
    {(v, set) => <Stack spacing={2}>
      <Alert severity="info">La unidad queda bloqueada contra disponibilidad hasta la fecha indicada.</Alert>
      <TextField select label="Cliente" value={v.customerId} onChange={(e) => set({ customerId: e.target.value })}>
        <MenuItem value="">Seleccionar por cotizacion o solicitud</MenuItem>
        {customers.map((x) => <MenuItem key={x.id} value={x.id}>{customerDisplayName(x)}</MenuItem>)}
      </TextField>
      <TextField select label="Cotizacion" value={v.quoteId} onChange={(e) => set({ quoteId: e.target.value })}>
        <MenuItem value="">Sin cotizacion</MenuItem>
        {quoteOptions.map((x) => <MenuItem key={x.id} value={x.id}>{x.number} - {x.customerFirstNames} {x.customerLastNames}</MenuItem>)}
      </TextField>
      <TextField select label="Solicitud de credito" value={v.creditApplicationId} onChange={(e) => set({ creditApplicationId: e.target.value })}>
        <MenuItem value="">Sin solicitud</MenuItem>
        {applicationOptions.map((x) => <MenuItem key={x.id} value={x.id}>{x.number} - {x.customerName}</MenuItem>)}
      </TextField>
      <TextField type="date" label="Vence separacion" value={v.reservationExpiresAt} onChange={(e) => set({ reservationExpiresAt: e.target.value })} InputLabelProps={{ shrink: true }} />
      <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={2} />
    </Stack>}
  </FormDialog>;
}

function ProductPhotosManager({ product }: { product: Product }) {
  const [photos, setPhotos] = useState<ProductPhoto[]>(product.photos ?? []);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<Notice>();

  useEffect(() => {
    setPhotos(product.photos ?? []);
    setNotice(undefined);
    setUploading(false);
  }, [product.id, product.photos]);

  const replaceProduct = (updated: Product) => {
    setPhotos(updated.photos ?? []);
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const formData = new FormData();
    setUploading(true);
    setNotice(undefined);
    try {
      for (const file of Array.from(files)) {
        const normalized = await normalizeProductPhoto(file);
        formData.append('files', normalized, normalized.name);
      }
      const { data } = await api.post<Product>(`/api/products/${product.id}/photos`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      replaceProduct(data);
      setNotice({ type: 'success', text: 'Fotos cargadas correctamente.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    } finally {
      setUploading(false);
    }
  };

  const setDefault = async (photo: ProductPhoto) => {
    try {
      const { data } = await api.put<Product>(`/api/products/${product.id}/photos/${photo.id}/quote-default`);
      replaceProduct(data);
      setNotice({ type: 'success', text: 'Foto principal del PDF actualizada.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  const remove = async (photo: ProductPhoto) => {
    try {
      const { data } = await api.delete<Product>(`/api/products/${product.id}/photos/${photo.id}`);
      replaceProduct(data);
      setNotice({ type: 'success', text: 'Foto eliminada.' });
    } catch (err) {
      setNotice({ type: 'error', text: apiError(err) });
    }
  };

  return <Paper variant="outlined" sx={{ p: 2, bgcolor: uiSoft }}>
    <Stack spacing={1.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
        <Box>
          <Typography variant="body2" color="text.secondary">Puedes cargar varias fotos y elegir cuál se imprime en la cotización. Los cambios de fotos se guardan de inmediato.</Typography>
        </Box>
        <Button component="label" variant="outlined" startIcon={<UploadFile />} disabled={uploading}>
          {uploading ? 'Subiendo...' : 'Adjuntar fotos'}
          <input hidden multiple type="file" accept="image/jpeg,image/jpg,image/png,image/webp" onChange={(event) => void upload(event.target.files)} />
        </Button>
      </Stack>
      {notice && <Alert severity={notice.type === 'success' ? 'success' : 'error'}>{notice.text}</Alert>}
      {photos.length === 0 && <Alert severity="info">Este producto aun no tiene fotos. La cotizacion se generara sin imagen del producto.</Alert>}
      {photos.length > 0 && <Box className="productPhotoGrid">
        {photos.map((photo) => <Paper key={photo.id} variant="outlined" className="productPhotoCard">
          <Box component="img" src={photo.dataUrl} alt={photo.fileName} className="productPhotoImage" />
          <Stack spacing={1} sx={{ p: 1 }}>
            <Tooltip title={photo.fileName}>
              <Typography variant="caption" noWrap>{photo.fileName}</Typography>
            </Tooltip>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip size="small" color={photo.isQuoteDefault ? 'success' : 'default'} label={photo.isQuoteDefault ? 'Foto PDF' : readableFileSize(photo.sizeBytes)} />
            </Stack>
            <Stack direction="row" gap={1}>
              <Button type="button" size="small" variant={photo.isQuoteDefault ? 'contained' : 'outlined'} onClick={() => void setDefault(photo)}>Usar en PDF</Button>
              <IconButton size="small" color="error" aria-label={`Eliminar foto ${photo.fileName}`} onClick={() => void remove(photo)}><Delete fontSize="small" /></IconButton>
            </Stack>
          </Stack>
        </Paper>)}
      </Box>}
    </Stack>
  </Paper>;
}

function quoteItemProduct(item: typeof emptyQuoteItem, products: Product[]) {
  return item.erpProduct ?? products.find(candidate => candidate.id === item.productId);
}

function quoteProductRequest(productId?: string, erpArticleId?: string) {
  return erpArticleId ? { erpArticleId } : { productId };
}

function QuoteEditor({ products, productCategories, quoteChargeConcepts, salesPoints, canChooseSalesPoint, whatsApp, erpCatalog, onSave, onSaved }: {
  products: Product[];
  productCategories: ProductCategory[];
  quoteChargeConcepts: QuoteChargeConcept[];
  salesPoints: QuoteSalesPoint[];
  canChooseSalesPoint: boolean;
  erpCatalog: boolean;
  whatsApp?: { enabled: boolean; testMode: boolean };
  onSave: (draft: typeof emptyQuote) => Promise<Quote>;
  onSaved: (quote: Quote) => void;
}) {
  const firstProduct = products[0];
  const activeChargeConcepts = normalizedQuoteChargeConcepts(quoteChargeConcepts);
  const initialChargeValues = quoteChargeDefaults(firstProduct, activeChargeConcepts);
  const initialChargeTotals = quoteChargeTotals({ ...emptyQuoteItem, chargeValues: initialChargeValues }, activeChargeConcepts, firstProduct);
  const initialItem = {
    ...emptyQuoteItem,
    productId: firstProduct?.id ?? '',
    productPrice: firstProduct?.price ?? 0,
    insurance: initialChargeTotals.insurance,
    administrativeFees: initialChargeTotals.administrativeFees,
    chargeValues: initialChargeValues
  };
  const initialSalesPoint = salesPoints[0];
  const initial = { ...emptyQuote, salesPointId: initialSalesPoint?.id ?? '', salesPointRateId: initialSalesPoint?.rates[0]?.id ?? '', productId: initialItem.productId, items: [initialItem] };
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityNotice, setIdentityNotice] = useState<Notice>();
  const [confirmNewQuote, setConfirmNewQuote] = useState(false);
  const [quoteResetVersion, setQuoteResetVersion] = useState(0);
  const [articleKeys, setArticleKeys] = useState([0]);
  const nextArticleKey = useRef(0);

  const lookupIdentity = async (value: typeof emptyQuote, set: (patch: Partial<typeof emptyQuote>) => void) => {
    const digits = identificationDigits(value.identificationNumber);
    if (Number(value.identificationType) !== 1) {
      setIdentityNotice({ type: 'error', text: 'La consulta esta disponible para cedula de ciudadania.' });
      return;
    }
    if (digits.length < 5) {
      setIdentityNotice({ type: 'error', text: 'Digite una cedula valida para consultar.' });
      return;
    }

    setIdentityLoading(true);
    setIdentityNotice(undefined);
    try {
      const { data } = await api.get<ColombianIdentityLookup>('/api/identity/colombia/cedula', { params: { documentNumber: digits } });
      set({
        identificationNumber: data.documentNumber || digits,
        sendByWhatsApp: false,
        customerFirstName: quoteCustomerName(data.firstName ?? value.customerFirstName),
        customerMiddleName: quoteCustomerName(data.middleName ?? value.customerMiddleName),
        customerLastName: quoteCustomerName(data.lastName ?? value.customerLastName),
        customerSecondLastName: quoteCustomerName(data.secondLastName ?? value.customerSecondLastName),
        customerFirstNames: quoteCustomerName(fullFirstNames(data.firstName ?? value.customerFirstName, data.middleName ?? value.customerMiddleName, value.customerFirstNames)),
        customerLastNames: quoteCustomerName(fullLastNames(data.lastName ?? value.customerLastName, data.secondLastName ?? value.customerSecondLastName, value.customerLastNames))
      });
      const extra = [data.expeditionCity, data.expeditionDepartment].filter(Boolean).join(', ');
      setIdentityNotice({
        type: 'success',
        text: data.source === 'database'
          ? 'Datos encontrados en la base del CRM.'
          : `Datos encontrados y guardados en clientes${extra ? ` - expedida en ${extra}` : ''}.`
      });
    } catch (err) {
      setIdentityNotice({ type: 'error', text: apiError(err) });
    } finally {
      setIdentityLoading(false);
    }
  };

  return <QuoteDraftPage initial={initial} onSave={onSave} onSaved={onSaved} getError={apiError}>
    {(v, set, controls) => {
      const quoteItems = v.items?.length ? v.items : [{ ...emptyQuoteItem, productId: v.productId }];
      const selectedSalesPointId = v.salesPointId || salesPoints[0]?.id || '';
      const selectedSalesPoint = salesPoints.find((salesPoint) => salesPoint.id === selectedSalesPointId);
      const salesPointRates = selectedSalesPoint?.rates.filter((rate) => rate.active) ?? [];
      const selectedSalesPointRateId = salesPointRates.some((rate) => rate.id === v.salesPointRateId)
        ? v.salesPointRateId
        : salesPointRates[0]?.id ?? '';
      const selected = (item: typeof emptyQuoteItem) => quoteItemProduct(item, products);
      const isBundleQuote = isQuoteBundle(quoteItems, quoteItems.flatMap(item => selected(item) ?? []), productCategories);
      const bundleTotal = quoteItems.reduce((sum, item) => sum + Number(item.productPrice || 0), 0);
      const updateItem = (index: number, patch: Partial<typeof emptyQuoteItem>) => {
        const items = quoteItems.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item);
        set({ items, productId: items[0]?.productId ?? '', downPayment: Number(items[0]?.downPayment ?? 0), insurance: Number(items[0]?.insurance ?? 0), administrativeFees: Number(items[0]?.administrativeFees ?? 0), termMonths: Number(items[0]?.termMonths ?? 24), monthlyInterestRate: Number(items[0]?.monthlyInterestRate ?? 2.2) });
      };
      const updateItemProduct = (index: number, selected?: Product) => {
        const chargeValues = quoteChargeDefaults(selected, activeChargeConcepts);
        const chargeTotals = quoteChargeTotals({ ...emptyQuoteItem, chargeValues }, activeChargeConcepts, selected);
        updateItem(index, {
          productId: selected?.id ?? '',
          erpProduct: erpCatalog ? selected : undefined,
          productPrice: selected?.price ?? 0,
          insurance: chargeTotals.insurance,
          administrativeFees: chargeTotals.administrativeFees,
          chargeValues,
          inventoryWarehouseCode: '',
          inventoryWarehouseName: '',
          inventoryPresentation: '',
          inventorySerialNumber: '',
          inventoryEngineNumber: '',
          inventoryChassisNumber: ''
        });
      };
      const addItem = () => {
        if (quoteItems.length >= 4) return;
        if (erpCatalog) {
          setArticleKeys([...articleKeys, ++nextArticleKey.current]);
          set({ items: [...quoteItems, { ...emptyQuoteItem }] });
          return;
        }
        const bundleCategory = products.find(p => p.id === quoteItems[0]?.productId)?.category;
        const selected = isBundleQuote
          ? products.find(p => p.category === bundleCategory && !quoteItems.some(item => item.productId === p.id)) ?? products.find(p => p.category === bundleCategory)
          : products[0];
        const chargeValues = quoteChargeDefaults(selected, activeChargeConcepts);
        const chargeTotals = quoteChargeTotals({ ...emptyQuoteItem, chargeValues }, activeChargeConcepts, selected);
        const items = [...quoteItems, {
          ...emptyQuoteItem,
          productId: selected?.id ?? '',
          productPrice: selected?.price ?? 0,
          insurance: chargeTotals.insurance,
          administrativeFees: chargeTotals.administrativeFees,
          chargeValues
        }];
        setArticleKeys([...articleKeys, ++nextArticleKey.current]);
        set({ items });
      };
      const removeItem = (index: number) => {
        const items = quoteItems.filter((_, itemIndex) => itemIndex !== index);
        const normalized = items.length ? items : [{ ...emptyQuoteItem, productId: products[0]?.id ?? '' }];
        setArticleKeys(items.length ? articleKeys.filter((_, itemIndex) => itemIndex !== index) : [++nextArticleKey.current]);
        set({ items: normalized, productId: normalized[0]?.productId ?? '' });
      };
      const resetQuote = () => {
        controls.reset({
          ...emptyQuote,
          salesPointId: selectedSalesPointId,
          salesPointRateId: salesPointRates[0]?.id ?? '',
          items: [{ ...emptyQuoteItem, chargeValues: {}, initialPaymentSchedule: [] }]
        });
        setIdentityNotice(undefined);
        setConfirmNewQuote(false);
        setArticleKeys([++nextArticleKey.current]);
        setQuoteResetVersion((version) => version + 1);
      };
      const selectedItems = quoteItems.filter((item) => item.productId);
      const clientName = [v.customerFirstName, v.customerMiddleName, v.customerLastName, v.customerSecondLastName].filter(Boolean).join(' ');
      return <Stack key={quoteResetVersion} spacing={{ xs: 2, sm: 2.25 }}>
        <ConfirmDialog open={confirmNewQuote} title="Iniciar nueva cotizacion" text="Se borraran los datos sin guardar del cliente, productos, cuota inicial, cuota extra y observaciones. Se conservara la sede seleccionada. ¿Desea continuar?" confirmLabel="Limpiar y empezar" onClose={() => setConfirmNewQuote(false)} onConfirm={async () => resetQuote()} />
        <Paper component="section" aria-labelledby="quote-client" className="quoteClientPanel" variant="outlined" sx={{ bgcolor: uiSurface }}>
          <div className="quoteClientGrid">
            <div className="quoteClientDetails">
              <Typography id="quote-client" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Datos del cliente</Typography>
              <div className="quoteIdentityGrid">
                <TextField select label="Tipo de documento" value={v.identificationType} onChange={(e) => set({ identificationType: Number(e.target.value) })}>
                  {identificationOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                </TextField>
                <TextField label="N.º de documento" value={v.identificationNumber} onChange={(e) => set({ identificationNumber: e.target.value, sendByWhatsApp: false })} />
                <Stack className="quoteIdentityActions" direction="row" useFlexGap flexWrap="wrap" gap={.75} alignItems="center" role="group" aria-label="Consultas de identificación">
                  <Button size="small" variant="outlined" disabled={identityLoading || !identificationDigits(v.identificationNumber)} onClick={() => void lookupIdentity(v, set)}>
                    {identityLoading ? 'Consultando…' : 'Consultar'}
                  </Button>
                  <IdentificationLookupAdornment identification={v.identificationNumber} inline />
                </Stack>
              </div>
              {identityNotice && <Alert severity={identityNotice.type === 'success' ? 'success' : identityNotice.type === 'info' ? 'info' : 'error'}>{identityNotice.text}</Alert>}
              <div className="quoteNameGrid">
                <TextField fullWidth required label="Primer nombre" value={v.customerFirstName} onChange={(e) => set({ customerFirstName: quoteCustomerName(e.target.value), customerFirstNames: fullFirstNames(quoteCustomerName(e.target.value), v.customerMiddleName) })} />
                <TextField fullWidth label="Segundo nombre" value={v.customerMiddleName} onChange={(e) => set({ customerMiddleName: quoteCustomerName(e.target.value), customerFirstNames: fullFirstNames(v.customerFirstName, quoteCustomerName(e.target.value)) })} />
                <TextField fullWidth required label="Primer apellido" value={v.customerLastName} onChange={(e) => set({ customerLastName: quoteCustomerName(e.target.value), customerLastNames: fullLastNames(quoteCustomerName(e.target.value), v.customerSecondLastName) })} />
                <TextField fullWidth label="Segundo apellido" value={v.customerSecondLastName} onChange={(e) => set({ customerSecondLastName: quoteCustomerName(e.target.value), customerLastNames: fullLastNames(v.customerLastName, quoteCustomerName(e.target.value)) })} />
              </div>
              <div className="quoteContactGrid" role="group" aria-label="Teléfono de contacto">
                <TextField label="Indicativo" value={v.phoneCountryCode} onChange={(e) => set({ phoneCountryCode: e.target.value, sendByWhatsApp: false })} />
                <TextField required label="WhatsApp / teléfono" value={v.phoneNumber} type="tel" slotProps={{ inputLabel: { shrink: true } }} onChange={(e) => set({ phoneNumber: e.target.value, sendByWhatsApp: false })} />
              </div>
              {whatsApp?.enabled && <Stack sx={{ mt: -.5 }}>
                <FormControlLabel control={<Checkbox size="small" checked={v.sendByWhatsApp}
                  onChange={(e) => set({ sendByWhatsApp: e.target.checked })} />}
                  label="El cliente autorizó recibir esta cotización por WhatsApp" />
                <Typography variant="caption" color="text.secondary">
                  {whatsApp.testMode ? 'Modo de prueba: escribe el número del destinatario verificado en Meta, no el número emisor de prueba.' : 'Se enviará automáticamente al número indicado al guardar.'}
                </Typography>
              </Stack>}
            </div>
            <div className="quoteSaleDetails" role="group" aria-labelledby="quote-sale-title">
              <Typography id="quote-sale-title" component="h3" variant="h6" fontWeight={850}>Sede y forma de pago</Typography>
              <TextField fullWidth required select label="Sede" value={selectedSalesPointId} disabled={!canChooseSalesPoint} onChange={(e) => {
                const salesPointId = e.target.value;
                const firstRateId = salesPoints.find((salesPoint) => salesPoint.id === salesPointId)?.rates.find((rate) => rate.active)?.id ?? '';
                set({ salesPointId, salesPointRateId: firstRateId });
              }} helperText={canChooseSalesPoint ? undefined : 'Sede asignada al vendedor.'}>
                {salesPoints.map((salesPoint) => <MenuItem key={salesPoint.id} value={salesPoint.id}>{salesPoint.name} - {salesPoint.city}</MenuItem>)}
              </TextField>
              <TextField fullWidth select label="Modalidad" value={v.isCash ? 'cash' : 'credit'} onChange={(e) => set({ isCash: e.target.value === 'cash' })}>
                <MenuItem value="credit">Crédito</MenuItem>
                <MenuItem value="cash">Contado</MenuItem>
              </TextField>
              {!v.isCash && <TextField fullWidth required select label="Tasa de financiación" value={selectedSalesPointRateId} disabled={!selectedSalesPointId || salesPointRates.length === 0} onChange={(e) => set({ salesPointRateId: e.target.value })} helperText={salesPointRates.length ? undefined : 'Esta sede no tiene tasas activas.'}>
                {salesPointRates.map((rate) => <MenuItem key={rate.id} value={rate.id}>{rate.name}</MenuItem>)}
              </TextField>}
            </div>
            <div className="quoteClientActions">
              <Tooltip title="Limpia los datos para otro cliente y conserva la sede seleccionada.">
                <span><Button type="button" size="small" variant="text" sx={{ color: uiMuted }} disabled={controls.saving || identityLoading} onClick={() => {
                  if (controls.dirty) setConfirmNewQuote(true);
                  else resetQuote();
                }}>Limpiar cotización</Button></span>
              </Tooltip>
            </div>
          </div>
        </Paper>
        <Stack component="section" aria-labelledby="quote-items" spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
            <Box>
              <Typography id="quote-items" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Artículos a cotizar</Typography>
              <Typography variant="body2" color="text.secondary">
                {erpCatalog ? 'Busca artículos sincronizados en Productos. El precio sugerido y las existencias por bodega se consultan en el ERP.' : 'Agrega los productos y revisa sus precios y plazos.'}
              </Typography>
            </Box>
            <Button variant="outlined" startIcon={<Add />} disabled={quoteItems.length >= 4 || (!erpCatalog && !products.length)} onClick={addItem}>Agregar artículo</Button>
          </Stack>
          {quoteItems.map((item, index) => {
            const selectedProduct = selected(item);
            const warehouses = item.erpProduct?.erpWarehouses?.filter(warehouse => warehouse.available > 0) ?? [];
            const chargeValues = quoteChargeValues(item, activeChargeConcepts, selectedProduct);
            const chargeTotals = quoteChargeTotals({ ...item, chargeValues }, activeChargeConcepts, selectedProduct);
            const simulationItem = { ...item, chargeValues, insurance: chargeTotals.insurance, administrativeFees: chargeTotals.administrativeFees };
            return <Paper key={articleKeys[index]} variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, bgcolor: uiSurface }}>
              <Stack spacing={1.5}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                  <Typography component="h3" fontWeight={850}>Artículo {index + 1}</Typography>
                  {quoteItems.length > 1 && <Button color="error" size="small" startIcon={<Delete />} onClick={() => removeItem(index)}>Quitar</Button>}
                </Stack>
                <Box sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, minmax(0, 1fr))',
                    md: 'repeat(auto-fit, minmax(132px, 1fr))'
                  },
                  gap: 1.5,
                  alignItems: 'start',
                  gridAutoRows: 'min-content',
                  minWidth: 0
                }}>
                  {erpCatalog ? <ErpQuoteProductPicker value={item.erpProduct} onChange={product => updateItemProduct(index, product)} /> : <Autocomplete
                    sx={{ gridColumn: { xs: '1', sm: 'span 2', lg: 'span 2' }, minWidth: 0 }}
                    value={selectedProduct ?? null}
                    options={products}
                    autoHighlight
                    clearOnBlur={false}
                    noOptionsText="No hay productos activos"
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    getOptionLabel={(product) => productSelectorLabel(product)}
                    filterOptions={(options, state) => {
                      const term = normalizeSearch(state.inputValue);
                      const filtered = term
                        ? options.filter((product) => productSearchText(product).includes(term))
                        : options;
                      return filtered.slice(0, 60);
                    }}
                    onChange={(_, product) => updateItemProduct(index, product ?? undefined)}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Producto"
                        placeholder="Buscar nombre, codigo, referencia o color"
                      />
                    )}
                    renderOption={(props, product) => (
                      <Box component="li" {...props} sx={{ display: 'flex', alignItems: 'stretch', gap: 1.25, py: 1.1 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography fontWeight={900} sx={{ fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {productName(product)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {[product.reference, product.brand, product.model, product.color].filter(Boolean).join(' · ') || product.category}
                          </Typography>
                        </Box>
                        <Stack spacing={0.25} alignItems="flex-end" sx={{ minWidth: 92 }}>
                          <Typography fontWeight={900} sx={{ fontSize: 13 }}>{product.price > 0 ? money(product.price) : 'Sin precio'}</Typography>
                          <Chip size="small" label={product.category || 'Catalogo'} sx={{ maxWidth: 110, height: 20, '& .MuiChip-label': { px: 0.75, fontSize: 10, overflow: 'hidden', textOverflow: 'ellipsis' } }} />
                        </Stack>
                      </Box>
                    )}
                  />}
                  {erpCatalog && warehouses.length > 0 && <Stack spacing={.75} sx={{ gridColumn: { xs: '1', sm: 'span 2' }, minWidth: 0 }}>
                      <TextField select label="Bodega (opcional)" value={item.inventoryWarehouseCode} onChange={event => {
                        const warehouse = warehouses.find(candidate => candidate.code === event.target.value);
                        updateItem(index, { inventoryWarehouseCode: warehouse?.code ?? '', inventoryWarehouseName: warehouse?.name ?? '' });
                      }}>
                        <MenuItem value="">Sin elegir bodega</MenuItem>
                        {warehouses.map(warehouse => <MenuItem key={warehouse.code} value={warehouse.code}>
                          {warehouse.name || warehouse.code} ({warehouse.code}) · {warehouse.available.toLocaleString('es-CO')} disponibles
                        </MenuItem>)}
                      </TextField>
                      <Stack direction="row" flexWrap="wrap" gap={.5} aria-label="Disponibilidad por bodega">
                        {warehouses.map(warehouse => <Chip key={warehouse.code} size="small" variant="outlined"
                          label={`${warehouse.name || warehouse.code}: ${warehouse.available.toLocaleString('es-CO')}`} />)}
                      </Stack>
                  </Stack>}
                  {!erpCatalog && (item.inventoryChassisNumber || item.inventoryEngineNumber || item.inventoryWarehouseName) && <Alert severity="info" sx={{ gridColumn: { md: '1 / -1' }, py: 0.5 }}>
                    Unidad seleccionada: {item.inventoryWarehouseName || 'Bodega'}{item.inventoryChassisNumber ? ` · Chasis ${item.inventoryChassisNumber}` : ''}{item.inventoryEngineNumber ? ` · Motor ${item.inventoryEngineNumber}` : ''}
                  </Alert>}
                  {!v.isCash && !isBundleQuote && <CurrencyField label="Cuota inicial" value={item.downPayment} onChange={(downPayment) => updateItem(index, { downPayment })} />}
                  {!v.isCash && !isBundleQuote && <CurrencyField label="Cuota extra" value={item.extraPayment} onChange={(extraPayment) => updateItem(index, { extraPayment })} />}
                  {erpCatalog ? <ErpQuotePriceField key={selectedProduct?.erpArticleId ?? 'none'} product={selectedProduct}
                    value={item.productPrice} onChange={productPrice => updateItem(index, { productPrice })} />
                    : <CurrencyField label="Precio" value={item.productPrice} onChange={(productPrice) => updateItem(index, { productPrice })} />}
                  {!v.isCash && !isBundleQuote && <QuoteTermField label="Plazos a cotizar" values={item.terms} maximum={quoteTermLimit(selectedProduct?.category)} onChange={terms => updateItem(index, { terms, termMonths: terms[0] || 0 })} />}
                  {!v.isCash && activeChargeConcepts.map((concept) => <CurrencyField
                    key={concept.id}
                    sx={{ minWidth: 0 }}
                    label={concept.name}
                    value={chargeValues[concept.id] ?? 0}
                    onChange={(amount) => {
                      const nextChargeValues = { ...chargeValues, [concept.id]: amount };
                      const totals = quoteChargeTotals({ ...item, chargeValues: nextChargeValues }, activeChargeConcepts, selectedProduct);
                      updateItem(index, { chargeValues: nextChargeValues, insurance: totals.insurance, administrativeFees: totals.administrativeFees });
                    }}
                  />)}
                  {!isBundleQuote && <Box sx={{ gridColumn: { xs: '1', sm: 'span 2', lg: 'span 2' }, minWidth: 0 }}>
                    <QuoteSimulationPreview isCash={v.isCash} value={simulationItem} selectedProduct={selectedProduct} salesPointId={selectedSalesPointId} salesPointRateId={selectedSalesPointRateId} compact />
                  </Box>}
                </Box>
                {!v.isCash && !isBundleQuote && <InitialPaymentPlanEditor
                  item={item}
                  onChange={(patch) => updateItem(index, patch)}
                />}
              </Stack>
            </Paper>;
          })}
          {isBundleQuote && <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={2}>
              <Typography fontWeight={900}>Condiciones de pago</Typography>
              <Typography>Total de artículos: {money(bundleTotal)}</Typography>
              {!v.isCash && <>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
                  <CurrencyField label="Cuota inicial" value={v.bundlePayment.downPayment} onChange={downPayment => set({ bundlePayment: { ...v.bundlePayment, downPayment } })} />
                  <CurrencyField label="Cuota extra" value={v.bundlePayment.extraPayment} onChange={extraPayment => set({ bundlePayment: { ...v.bundlePayment, extraPayment } })} />
                  <QuoteTermField label="Plazos" values={v.bundlePayment.terms} maximum={Math.min(...quoteItems.map(item => quoteTermLimit(selected(item)?.category)))} onChange={terms => set({ bundlePayment: { ...v.bundlePayment, terms, termMonths: terms[0] || 0 } })} />
                </Box>
                <InitialPaymentPlanEditor item={v.bundlePayment} onChange={patch => set({ bundlePayment: { ...v.bundlePayment, ...patch } })} />
              </>}
              <QuoteSimulationPreview isCash={v.isCash} value={{ ...v.bundlePayment, productPrice: bundleTotal }}
                bundleItems={quoteItems.map(item => {
                  const product = selected(item);
                  return { ...item, ...quoteChargeTotals(item, activeChargeConcepts, product), product };
                })}
                selectedProduct={selected(quoteItems[0])} salesPointId={selectedSalesPointId} salesPointRateId={selectedSalesPointRateId} compact />
            </Stack>
          </Paper>}
          {isBundleQuote && <Alert severity="info">
            Los artículos seleccionados suman {money(bundleTotal)} antes de promociones{v.isCash ? ', de contado.' : ', antes de descontar la inicial completa.'}
          </Alert>}
        </Stack>
        <Paper component="section" aria-labelledby="quote-summary" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={1.75}>
            <Box>
              <Typography id="quote-summary" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Resumen de la cotización</Typography>
              <Typography variant="body2" color="text.secondary">Revisa los artículos seleccionados y agrega observaciones si las necesitas.</Typography>
            </Box>
            <Stack direction="row" gap={1} useFlexGap flexWrap="wrap">
              <Chip label={clientName || 'Cliente por completar'} variant="outlined" sx={{ maxWidth: '100%' }} />
              <Chip label={selectedSalesPoint?.name || 'Sede por seleccionar'} variant="outlined" sx={{ maxWidth: '100%' }} />
              <Chip label={v.isCash ? 'Contado' : 'Crédito'} color="primary" variant="outlined" />
            </Stack>
            {selectedItems.length > 0 ? <Stack component="ul" spacing={.75} sx={{ p: 0, m: 0, listStyle: 'none' }}>
              {selectedItems.map((item, index) => {
                const product = selected(item);
                const terms = isBundleQuote ? v.bundlePayment.terms : item.terms;
                return <Stack component="li" key={`${item.productId}-${index}`} direction={{ xs: 'column', sm: 'row' }} gap={{ xs: .25, sm: 2 }} justifyContent="space-between" sx={{ bgcolor: uiSoft, px: 1.5, py: 1, borderRadius: 1 }}>
                  <Box>
                    <Typography fontWeight={800}>{product ? productName(product) : `Artículo ${index + 1}`}</Typography>
                    {!v.isCash && <Typography variant="caption" color="text.secondary">{terms.length ? `Plazos: ${terms.join(' · ')} cuotas` : 'Plazo por seleccionar'}</Typography>}
                  </Box>
                  <Typography variant="body2" component="span" sx={{ whiteSpace: 'nowrap' }}>
                    {erpCatalog ? 'Precio a cotizar' : 'Precio ingresado'}: <strong>{erpCatalog ? erpQuotePrice(item.productPrice) : money(item.productPrice)}</strong>
                  </Typography>
                </Stack>;
              })}
            </Stack> : <Typography color="text.secondary" variant="body2">No hay artículos seleccionados todavía.</Typography>}
            <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={3} />
          </Stack>
        </Paper>
      </Stack>;
    }}
  </QuoteDraftPage>;
}

type QuotePreviewItem = typeof emptyQuoteItem & { product?: Product };
type QuotePreviewState = { request: string; attempt: number } & (
  { status: 'loading' } | { status: 'ready'; result: QuoteSimulationResult } | { status: 'error'; message: string }
);

function QuoteSimulationPreview({ value, selectedProduct, salesPointId, salesPointRateId, compact = false, isCash = false, bundleItems }: { bundleItems?: QuotePreviewItem[]; isCash?: boolean; value: typeof emptyQuoteItem; selectedProduct?: Product; salesPointId?: string; salesPointRateId?: string; compact?: boolean }) {
  const [state, setState] = useState<QuotePreviewState>();
  const [attempt, setAttempt] = useState(0);
  const items = bundleItems ?? [{ ...value, product: selectedProduct }];
  const maxTerm = Math.min(...items.map(item => quoteTermLimit(item.product?.category)));
  const hasPrices = items.every(({ product, productPrice }) => {
    if (product?.erpArticleId) return validErpQuotePrice(productPrice);
    if (Number(productPrice) > 0) return true;
    const branchPrice = isApplianceCategoryName(product?.category) ? product?.salesPointPrices
      ?.filter(price => price.active && price.salesPointId === salesPointId)
      .sort((left, right) => (right.priceValidFrom ?? '').localeCompare(left.priceValidFrom ?? ''))[0]?.price : undefined;
    return Number(branchPrice ?? product?.price) > 0;
  });
  const waitingFor = !selectedProduct?.id || !items.length || items.some(item => !item.product?.id) ? 'Selecciona un producto para ver la cotización.'
    : !hasPrices ? 'Ingresa el precio para ver la cotización.'
      : !salesPointId ? 'Selecciona la sede para ver la cotización.'
        : !isCash && (!value.terms.length || value.terms.some(term => !Number.isInteger(term) || term < 1 || term > maxTerm))
          ? 'Selecciona un plazo válido para calcular las cuotas.' : '';
  const request = waitingFor ? '' : JSON.stringify({
    isCash,
    terms: isCash ? null : value.terms,
    items: bundleItems?.map(({ productId, product, productPrice, insurance, administrativeFees }) => ({
      ...quoteProductRequest(productId, product?.erpArticleId), productPrice, insurance, administrativeFees,
      useManualPrice: Boolean(product?.erpArticleId && productPrice !== product.price)
    })) ?? null,
    ...quoteProductRequest(selectedProduct?.id, selectedProduct?.erpArticleId),
    productPrice: Math.max(Number(value.productPrice) || 0, 0),
    useManualPrice: !bundleItems && Boolean(selectedProduct?.erpArticleId && value.productPrice !== selectedProduct.price),
    downPayment: isCash ? 0 : quotePayments(value.downPayment, value.extraPayment).downPayment,
    insurance: isCash ? 0 : Number(value.insurance),
    administrativeFees: isCash ? 0 : Number(value.administrativeFees),
    termMonths: isCash ? 0 : Number(value.termMonths),
    monthlyInterestRate: isCash ? 0 : Number(value.monthlyInterestRate),
    salesPointId,
    salesPointRateId: isCash ? null : salesPointRateId || null
  });

  useEffect(() => {
    setState(undefined);
    if (!request) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState({ request, attempt, status: 'loading' });
      api.post<QuoteSimulationResult>('/api/quotes/simulate', JSON.parse(request), {
        signal: controller.signal,
        timeout: 15000
      })
        .then(({ data }) => {
          if (!controller.signal.aborted) setState({ request, attempt, status: 'ready', result: data });
        })
        .catch((err: AxiosError) => {
          if (!controller.signal.aborted) setState({ request, attempt, status: 'error', message: err.code === 'ECONNABORTED'
            ? 'El cálculo tardó demasiado. Intenta de nuevo.' : apiError(err) });
        });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [request, attempt]);

  const current = state?.request === request && state.attempt === attempt ? state : undefined;
  const preview = current?.status === 'ready' ? current.result : undefined;

  return <Paper variant="outlined" sx={{ p: compact ? 1.25 : 2, bgcolor: compact ? uiSurface : uiSoft, height: '100%' }}>
    <Stack spacing={compact ? 0.75 : 1.5}>
      {waitingFor && <Typography variant="body2" color="text.secondary">{waitingFor}</Typography>}
      {!waitingFor && !current && <Typography variant="body2" color="text.secondary">Vista previa de la cotización</Typography>}
      {current?.status === 'loading' && <>
        <LinearProgress aria-label="Calculando cotización" />
        <Typography variant="body2" role="status">{isCash ? 'Calculando precio de contado…' : 'Calculando alternativas…'}</Typography>
      </>}
      {current?.status === 'error' && <Alert severity="warning" action={<Button size="small" color="inherit" onClick={() => setAttempt(count => count + 1)}>Reintentar</Button>}>{current.message}</Alert>}
      {preview?.salesPointRateName && <Typography variant="caption" color="primary" fontWeight={800}>Tasa: {preview.salesPointRateName}</Typography>}
      {preview && (isCash ? <Box><Typography fontWeight={800}>Contado</Typography><Typography variant="caption" color="text.secondary">Precio de contado</Typography><Typography fontWeight={900}>{money(preview.discountedProductPrice)}</Typography>{preview.promotionDiscount > 0 && <Typography color="success.main">Descuento: {money(preview.promotionDiscount)}</Typography>}</Box> : compact
        ? <Stack spacing={0.5}>
          {preview.promotionDiscount > 0 && <Typography variant="caption" color="success.main" fontWeight={800}>{preview.promotionName ?? 'Promocion'}: -{money(preview.promotionDiscount)}</Typography>}
          <Box><Typography variant="caption" color="text.secondary">Financiado</Typography><Typography fontWeight={800}>{money(preview.financedAmount)}</Typography></Box>
          {(preview.financingOptions ?? []).map(option => <Stack key={option.termMonths} direction="row" justifyContent="space-between" gap={1}>
            <Typography>{option.termMonths} cuotas</Typography><Typography fontWeight={800}>{money(option.monthlyPayment)}</Typography>
          </Stack>)}
        </Stack>
        : <FieldGrid columns={3}>
          <Box><Typography variant="caption" color="text.secondary">Valor producto</Typography><Typography fontWeight={700}>{money(preview.discountedProductPrice)}</Typography>{preview.promotionDiscount > 0 && <Typography variant="caption" color="success.main">Descuento {money(preview.promotionDiscount)}</Typography>}</Box>
          <Box><Typography variant="caption" color="text.secondary">Total financiado</Typography><Typography fontWeight={700}>{money(preview.financedAmount)}</Typography></Box>
          <Box><Typography variant="caption" color="text.secondary">Cuota aproximada</Typography><Typography fontWeight={700}>{money(preview.estimatedMonthlyPayment)}</Typography></Box>
        </FieldGrid>)}
    </Stack>
  </Paper>;
}

function InitialPaymentPlanEditor({ item, onChange }: { item: typeof emptyQuoteItem; onChange: (patch: Partial<typeof emptyQuoteItem>) => void }) {
  const schedule = item.initialPaymentSchedule ?? [];
  const downPayment = Math.max(Number(item.downPayment) || 0, 0);
  const extraPayment = Math.max(Number(item.extraPayment) || 0, 0);
  const scheduledAmount = schedule.reduce((sum, payment) => sum + Math.max(Number(payment.amount) || 0, 0), 0);
  const { balance, excess: overpaid, downPayment: completeDownPayment } = quotePayments(downPayment, extraPayment, scheduledAmount);
  const sortedPaymentDates = schedule.map((payment) => payment.dueDate).filter(Boolean).sort();
  const creditStartDate = sortedPaymentDates.length ? sortedPaymentDates[sortedPaymentDates.length - 1] : today;
  const updatePayment = (index: number, patch: Partial<{ dueDate: string; amount: number }>) => {
    onChange({ initialPaymentSchedule: schedule.map((payment, paymentIndex) => paymentIndex === index ? { ...payment, ...patch } : payment) });
  };
  const addPayment = () => {
    onChange({ initialPaymentSchedule: [...schedule, { dueDate: addDaysIso(today, (schedule.length + 1) * 30), amount: balance > 0 ? balance : 0 }] });
  };
  const removePayment = (index: number) => {
    onChange({ initialPaymentSchedule: schedule.filter((_, paymentIndex) => paymentIndex !== index) });
  };

  if (extraPayment <= 0 && !schedule.length) {
    return <Alert severity="info" sx={{ py: 0.5 }}>Cuota inicial completa: {money(completeDownPayment)}. Sin cuota extra por programar.</Alert>;
  }

  return <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#fff' }}>
    <Stack spacing={1.25}>
      <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ xs: 'stretch', md: 'center' }} justifyContent="space-between" gap={1}>
        <Box>
          <Typography fontWeight={900} fontSize={14}>Plan de pago de cuota extra</Typography>
          <Typography color="text.secondary" fontSize={12.5}>
            Distribuya únicamente la cuota extra. El crédito inicia cuando la inicial esté completa{creditStartDate ? `: ${new Date(creditStartDate).toLocaleDateString()}` : ''}.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Chip size="small" label={`Inicial completa ${money(completeDownPayment)}`} />
          <Chip size="small" label={`Cuota extra ${money(extraPayment)}`} />
          <Chip size="small" color={balance > 0 ? 'warning' : overpaid > 0 ? 'error' : 'success'} label={overpaid > 0 ? `Exceso ${money(overpaid)}` : `Saldo ${money(balance)}`} />
          <Button size="small" variant="outlined" startIcon={<Add />} onClick={addPayment}>Agregar pago</Button>
        </Stack>
      </Stack>
      {!!schedule.length && <Stack spacing={0.75}>
        {schedule.map((payment, index) => <Box key={index} sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr auto' },
          gap: 1,
          alignItems: 'center'
        }}>
          <TextField size="small" type="date" label={`Pago ${index + 1}`} value={payment.dueDate} onChange={(e) => updatePayment(index, { dueDate: e.target.value })} InputLabelProps={{ shrink: true }} />
          <CurrencyField size="small" label="Valor" value={payment.amount} onChange={(amount) => updatePayment(index, { amount })} />
          <IconButton color="error" onClick={() => removePayment(index)}><Delete fontSize="small" /></IconButton>
        </Box>)}
      </Stack>}
      {balance > 0 && <Alert severity="warning" sx={{ py: 0.5 }}>Falta programar {money(balance)} de la cuota extra.</Alert>}
      {overpaid > 0 && <Alert severity="error" sx={{ py: 0.5 }}>Los pagos superan la cuota extra por {money(overpaid)}.</Alert>}
    </Stack>
  </Paper>;
}

function QuotePdfPreviewDialog({ quote, onClose, onDownload }: { quote?: Quote; onClose: () => void; onDownload: (quote: Quote) => Promise<void> }) {
  const muiTheme = useTheme();
  const fullScreen = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let objectUrl = '';
    if (!quote) {
      setUrl('');
      setError('');
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setError('');
    api.get<Blob>(`/api/quotes/${quote.id}/pdf?t=${Date.now()}`, { responseType: 'blob' })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      })
      .catch((err) => setError(apiError(err)))
      .finally(() => setLoading(false));

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [quote?.id]);

  const print = () => {
    if (!url) return;
    const win = window.open(url, '_blank');
    if (!win) {
      setError('El navegador bloqueo la ventana de impresion. Permita ventanas emergentes para imprimir.');
      return;
    }
    win.addEventListener('load', () => {
      win.focus();
      win.print();
    }, { once: true });
  };

  return <Dialog open={!!quote} onClose={onClose} fullWidth maxWidth="lg" fullScreen={fullScreen}>
    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
      <Box>
        <Typography fontWeight={900}>Vista previa de cotizacion</Typography>
        <Typography variant="caption" color="text.secondary">{quote?.number}</Typography>
      </Box>
      <IconButton onClick={onClose}><Close /></IconButton>
    </DialogTitle>
    <DialogContent sx={{ p: { xs: 1.5, sm: 2 } }}>
      <Stack spacing={2}>
        {quote && <QuoteWhatsAppStatus key={quote.id} quoteId={quote.id} initialStatus={quote.whatsAppStatus} />}
        {loading && <LinearProgress />}
        {error && <Alert severity="error">{error}</Alert>}
        {!loading && !error && url && <Box
          component="iframe"
          title={`Cotizacion ${quote?.number}`}
          src={url}
          sx={{
            width: '100%',
            height: { xs: '70vh', sm: '76vh' },
            border: '1px solid #d8e0e8',
            borderRadius: 1,
            bgcolor: uiSoft
          }}
        />}
      </Stack>
    </DialogContent>
    <DialogActions sx={{ px: { xs: 2, sm: 3 }, pb: 2, flexWrap: 'wrap' }}>
      <Button onClick={onClose}>Cerrar</Button>
      <Button startIcon={<Download />} disabled={!quote || !url} onClick={() => quote && void onDownload(quote)}>Descargar PDF</Button>
      <Button variant="contained" disabled={!url} onClick={print}>Imprimir</Button>
    </DialogActions>
  </Dialog>;
}

function quoteSaleDetails(quote: Quote | undefined, productId: string, products: Product[], termMonths?: number): CreditFormDetails {
  if (!quote) return {};
  const item = quote.items?.find((candidate) => candidate.productId === productId) ?? quote.items?.[0];
  const product = products.find((candidate) => candidate.id === (item?.productId ?? productId));
  const financing = quote.isBundle || !item ? quote : item;
  const selectedTerm = termMonths ?? financing.termMonths;
  const registration = item?.productRegistrationFee ?? product?.registrationFee;
  const monthlyPayment = financing.financingOptions?.find((option) => option.termMonths === selectedTerm)?.monthlyPayment
    ?? (selectedTerm === financing.termMonths ? financing.estimatedMonthlyPayment : undefined);
  const initialBalance = quote.isBundle ? quote.initialPaymentBalance : item?.initialPaymentBalance ?? quote.initialPaymentBalance;
  const initialSchedule = quote.isBundle ? quote.initialPaymentSchedule : item?.initialPaymentSchedule ?? quote.initialPaymentSchedule;
  return {
    zone: quote.salesPointName || undefined,
    advisor: quote.advisorName || quote.creatorEmail || undefined,
    salesPoint: quote.salesPointName || undefined,
    businessType: quote.creditType || undefined,
    extraPayment: initialBalance > 0 ? initialBalance : undefined,
    extraPaymentCount: initialSchedule?.length ? initialSchedule.length : undefined,
    monthlyPayment: monthlyPayment && monthlyPayment > 0 ? monthlyPayment : undefined,
    soat: financing.insurance > 0 ? financing.insurance : undefined,
    registration: registration && registration > 0 ? registration : undefined,
    totalCredit: financing.financedAmount > 0 ? financing.financedAmount : undefined,
    vehicleType: item?.productCategory || product?.category || undefined,
    vehicleLine: item?.productLine || product?.line || undefined,
    vehicleVariant: item?.productVersion || product?.version || undefined,
    vehicleModel: item?.productModel || product?.model || (item?.productYear || product?.year ? String(item?.productYear ?? product?.year) : undefined),
    vehicleColor: item?.productColor || product?.color || undefined,
    vehicleEngineCc: item?.productEngineCc || product?.engineCc ? String(item?.productEngineCc ?? product?.engineCc) : undefined,
    vehicleChassis: item?.inventoryChassisNumber || undefined,
    vehicleBrand: item?.productBrand || product?.brand || undefined,
    vehicleEngine: item?.inventoryEngineNumber || undefined
  };
}

function mergeMissingCreditDetails(saved: CreditFormDetails | null | undefined, suggested: CreditFormDetails): CreditFormDetails {
  return { ...suggested, ...Object.fromEntries(Object.entries(saved ?? {}).filter(([, value]) => value !== null && value !== '')) };
}

const creditDraftSections = [
  { id: 'credit-client', label: 'Cliente' },
  { id: 'credit-product', label: 'Crédito' },
  { id: 'credit-references', label: 'Referencias' },
  { id: 'credit-codebtors', label: 'Codeudores' },
  { id: 'credit-notes', label: 'Observaciones' }
] as const;

type CreditReferenceFields = Pick<CreditCoDebtor, 'reference1Name' | 'reference1Mobile' | 'reference1Relationship' | 'reference2Name' | 'reference2Mobile' | 'reference2Relationship' | 'formDetails'>;

function CreditReferences({ value, onChange, phoneFieldProps }: {
  value: CreditReferenceFields;
  onChange: (patch: Partial<CreditReferenceFields>) => void;
  phoneFieldProps: (key: string) => { error: boolean; helperText: string | undefined };
}) {
  return <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
    {([1, 2] as const).map((number) => {
      const name = `reference${number}Name` as const;
      const phone = `reference${number}Mobile` as const;
      const relation = `reference${number}Relationship` as const;
      const address = `reference${number}Address` as const;
      return <Paper key={number} component="section" aria-label={`Referencia ${number}`} variant="outlined" sx={{ p: 1.5, bgcolor: uiSoft }}>
        <Typography component="h3" fontWeight={800} color="primary.main" sx={{ mb: 1.5 }}>Referencia {number}</Typography>
        <FieldGrid columns={2}>
          <TextField fullWidth required label={`Nombre referencia ${number}`} value={value[name] ?? ''} onChange={(e) => onChange({ [name]: e.target.value })} />
          <TextField fullWidth required label={`Celular referencia ${number}`} value={value[phone] ?? ''} onChange={(e) => onChange({ [phone]: e.target.value })} {...phoneFieldProps(phone)} />
          <TextField fullWidth required label={`Relación referencia ${number}`} value={value[relation] ?? ''} onChange={(e) => onChange({ [relation]: e.target.value })} />
          <TextField fullWidth label={`Dirección referencia ${number}`} value={value.formDetails?.[address] ?? ''}
            onChange={(e) => onChange({ formDetails: { ...value.formDetails, [address]: e.target.value } })} inputProps={{ maxLength: 500 }} />
        </FieldGrid>
      </Paper>;
    })}
  </Box>;
}

function CreditApplicationEditor({ item: application, startingQuoteId, customers, products, productCategories, quotes, backTo, onSave, onSaved }: {
  item?: CreditApplication; startingQuoteId: string | null; customers: Customer[]; products: Product[];
  productCategories: ProductCategory[]; quotes: Quote[]; backTo: string;
  onSave: (payload: typeof emptyCreditApplication) => Promise<CreditApplication>; onSaved: (saved: CreditApplication) => void;
}) {
  const currentUser = useAuthStore((state) => state.user);
  const quote = quotes.find((x) => x.id === (application ? application.quoteId : startingQuoteId));
  const quoteCustomer = customers.find((customer) => customer.id === quote?.customerId);
  const initialQuoteItem = quote?.items?.[0];
  const initialProductId = application?.productId ?? initialQuoteItem?.productId ?? quote?.productId ?? '';
  const initialTermMonths = application?.termMonths ?? (quote?.isBundle ? quote.termMonths : initialQuoteItem?.termMonths ?? quote?.termMonths);
  const initialSaleDetails = quoteSaleDetails(quote, initialProductId, products, initialTermMonths);
  const initial = application ? {
    firstDueDate: application.firstDueDate?.slice(0, 10) ?? '',
    formDetails: mergeMissingCreditDetails(application.formDetails, initialSaleDetails),
    coDebtors: (application.coDebtors ?? []).filter((person) => person.active).map((person) => ({ ...emptyCoDebtor, ...person })),
    customerId: application.customerId,
    productId: application.productId,
    quoteId: application.quoteId ?? '',
    dealId: application.dealId ?? '',
    identificationType: application.identificationType,
    identificationNumber: application.identificationNumber,
    birthDate: application.birthDate?.slice(0, 10) ?? '',
    mobile: application.mobile,
    address: application.address ?? '',
    city: application.city ?? '',
    occupation: application.occupation ?? '',
    monthlyIncome: application.monthlyIncome,
    downPayment: application.downPayment,
    termMonths: application.termMonths,
    motorcycleValue: application.motorcycleValue,
    coDebtorName: application.coDebtorName ?? '',
    coDebtorIdentification: application.coDebtorIdentification ?? '',
    coDebtorMobile: application.coDebtorMobile ?? '',
    coDebtorRelationship: application.coDebtorRelationship ?? '',
    coDebtorMonthlyIncome: application.coDebtorMonthlyIncome ?? 0,
    reference1Name: application.reference1Name ?? '',
    reference1Mobile: application.reference1Mobile ?? '',
    reference1Relationship: application.reference1Relationship ?? '',
    reference2Name: application.reference2Name ?? '',
    reference2Mobile: application.reference2Mobile ?? '',
    reference2Relationship: application.reference2Relationship ?? '',
    coDebtorReference1Name: application.coDebtorReference1Name ?? '',
    coDebtorReference1Mobile: application.coDebtorReference1Mobile ?? '',
    coDebtorReference1Relationship: application.coDebtorReference1Relationship ?? '',
    coDebtorReference2Name: application.coDebtorReference2Name ?? '',
    coDebtorReference2Mobile: application.coDebtorReference2Mobile ?? '',
    coDebtorReference2Relationship: application.coDebtorReference2Relationship ?? '',
    status: application.status,
    notes: application.notes ?? ''
  } : { ...emptyCreditApplication,
    formDetails: initialSaleDetails,
    customerId: quote?.customerId ?? customers[0]?.id ?? '',
    quoteId: quote?.id ?? '',
    productId: initialQuoteItem?.productId ?? quote?.productId ?? products.find((product) => product.active)?.id ?? '',
    identificationType: quote?.identificationType ?? quoteCustomer?.identificationType ?? 1,
    identificationNumber: quote?.identificationNumber ?? quoteCustomer?.identificationNumber ?? '',
    mobile: quoteCustomer?.phone ?? '',
    address: quoteCustomer?.address ?? '',
    city: quoteCustomer?.city ?? '',
    motorcycleValue: quote?.isBundle ? quote.productPrice : initialQuoteItem?.productPrice ?? quote?.productPrice ?? products.find((product) => product.active)?.price ?? 0,
    downPayment: quote?.isBundle ? quote.downPayment : initialQuoteItem?.downPayment ?? quote?.downPayment ?? 0,
    termMonths: quote?.isBundle ? quote.termMonths : initialQuoteItem?.termMonths ?? quote?.termMonths ?? 24 };
  const config: DraftPageConfig = {
    title: application ? 'Editar solicitud de crédito' : 'Nueva solicitud de crédito',
    subtitle: application ? `${application.number} · ${application.customerName}` : 'Completa los datos del cliente, las condiciones del crédito y las referencias antes de guardar.',
    sectionLabel: 'Secciones de la solicitud', sections: creditDraftSections, fieldsetLabel: 'Datos de la solicitud de crédito',
    saveLabel: 'Guardar solicitud', backLabel: 'Volver a solicitudes', backTo,
    unsavedLabel: application ? 'Sin cambios pendientes' : 'La solicitud no se ha guardado',
    discardTitle: '¿Salir sin guardar la solicitud?', discardDescription: 'Se perderán los cambios que aún no hayas guardado.'
  };
  return <QuoteDraftPage initial={initial} onSave={onSave} onSaved={onSaved} getError={apiError} config={config}>
    {(v, set) => {
      const selectedQuote = quotes.find((x) => x.id === v.quoteId);
      const quotedItems = selectedQuote?.items?.length ? selectedQuote.items : selectedQuote ? [{
        productId: selectedQuote.productId,
        productName: selectedQuote.productName,
        productPrice: selectedQuote.productPrice,
        downPayment: selectedQuote.downPayment,
        termMonths: selectedQuote.termMonths
      }] : [];
      const availableProducts = products.filter((product) => product.active || product.id === v.productId);
      const selectedProduct = products.find((x) => x.id === v.productId);
      const selectedCustomer = customers.find((x) => x.id === v.customerId);
      const clientReferencesComplete = [v.reference1Name, v.reference1Mobile, v.reference1Relationship, v.reference2Name, v.reference2Mobile, v.reference2Relationship].every((value) => value.trim());
      const duplicatePhones = findDuplicateCreditPhones(v);
      const phoneFieldProps = (path: string) => {
        const helperText = creditPhoneFieldError(duplicatePhones, path);
        return { error: !!helperText, helperText };
      };
      const updateCoDebtor = (index: number, patch: Partial<CreditCoDebtor>) => set({ coDebtors: v.coDebtors.map((person, i) => i === index ? { ...person, ...patch } : person) });
      return <Stack spacing={2.5}>
        {duplicatePhones.length > 0 && <Alert severity="error">
          <Typography fontWeight={800}>Corrija los teléfonos repetidos antes de guardar.</Typography>
          {duplicatePhones.map(group => <Typography key={group.phone} variant="body2" sx={{ mt: 0.5 }}>
            {group.phone}: {group.fields.map(field => field.label).join(' · ')}
          </Typography>)}
        </Alert>}
        <Paper component="section" aria-labelledby="credit-client" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Typography id="credit-client" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Origen y cliente</Typography>
            <FieldGrid columns={2}>
              <Autocomplete
                fullWidth
                options={quotes}
                value={selectedQuote ?? null}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                getOptionLabel={(option) => `${option.number} - ${fullFirstNames(option.customerFirstName, option.customerMiddleName, option.customerFirstNames)} ${fullLastNames(option.customerLastName, option.customerSecondLastName, option.customerLastNames)}`.trim()}
                filterOptions={(options, { inputValue }) => {
                  const terms = normalizeSearch(inputValue).split(/\s+/).filter(Boolean);
                  return options.filter((option) => {
                    const text = normalizeSearch([option.number, option.identificationNumber,
                      fullFirstNames(option.customerFirstName, option.customerMiddleName, option.customerFirstNames),
                      fullLastNames(option.customerLastName, option.customerSecondLastName, option.customerLastNames)].join(' '));
                    return terms.every((term) => text.includes(term));
                  });
                }}
                noOptionsText="No se encontraron cotizaciones"
                clearText="Quitar cotización"
                openText="Buscar cotización"
                closeText="Cerrar opciones"
                renderOption={(props, option) => <li {...props} key={option.id}>
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography fontWeight={800} fontSize={13}>{fullFirstNames(option.customerFirstName, option.customerMiddleName, option.customerFirstNames)} {fullLastNames(option.customerLastName, option.customerSecondLastName, option.customerLastNames)}</Typography>
                    <Typography fontSize={12} color="text.secondary">{option.number}{option.identificationNumber ? ` · ${option.identificationNumber}` : ''}</Typography>
                  </Box>
                </li>}
                renderInput={(params) => <TextField {...params} label="Buscar cotización" placeholder="Nombre, cédula o número" helperText="Escriba para buscar. Puede continuar sin cotización." />}
                onChange={(_, selected) => {
                const customer = customers.find((candidate) => candidate.id === selected?.customerId);
                const firstItem = selected?.items?.[0];
                const selectedProductId = firstItem?.productId ?? selected?.productId ?? v.productId;
                set({
                  quoteId: selected?.id ?? '',
                  customerId: selected?.customerId ?? v.customerId,
                  productId: selectedProductId,
                  identificationType: selected?.identificationType ?? v.identificationType,
                  identificationNumber: selected?.identificationNumber ?? v.identificationNumber,
                  mobile: customer?.phone ?? v.mobile,
                  address: customer?.address ?? v.address,
                  city: customer?.city ?? v.city,
                  motorcycleValue: selected ? selected.isBundle ? selected.productPrice : firstItem?.productPrice ?? selected.productPrice : v.motorcycleValue,
                  downPayment: selected ? selected.isBundle ? selected.downPayment : firstItem?.downPayment ?? selected.downPayment : v.downPayment,
                  termMonths: selected ? selected.isBundle ? selected.termMonths : firstItem?.termMonths ?? selected.termMonths : v.termMonths,
                  formDetails: selected ? { ...v.formDetails, ...quoteSaleDetails(selected, selectedProductId, products) } : v.formDetails
                });
              }} />
              <TextField required select disabled={!!selectedQuote} label="Cliente" value={v.customerId} onChange={(e) => set({ customerId: e.target.value })} helperText={selectedQuote ? 'Cliente asociado a la cotización seleccionada.' : undefined}>{customers.map((x) => <MenuItem key={x.id} value={x.id}>{x.firstNames || x.name} {x.lastNames}</MenuItem>)}</TextField>
            </FieldGrid>
            <Alert severity="info">
              Vendedor: {selectedQuote?.advisorName || v.formDetails?.advisor || application?.sellerName || currentUser?.fullName || 'Sin asignar'}
              {' · '}Punto de venta: {selectedQuote?.salesPointName || v.formDetails?.salesPoint || application?.salesPointName || currentUser?.salesPointName || 'Sin asignar'}
            </Alert>
            <Box sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(180px, .7fr) minmax(160px, 1fr) auto' },
              gap: 1.5,
              alignItems: 'center'
            }}>
              <TextField fullWidth required select label="Tipo identificacion" value={v.identificationType} onChange={(e) => set({ identificationType: Number(e.target.value) })}>{identificationOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}</TextField>
              <TextField fullWidth required label="Numero identificacion" value={v.identificationNumber} onChange={(e) => set({ identificationNumber: e.target.value })} />
              <IdentificationLookupAdornment identification={v.identificationNumber} inline />
            </Box>
            <FieldGrid columns={4}>
              <TextField fullWidth label="Fecha nacimiento" type="date" value={v.birthDate} onChange={(e) => set({ birthDate: e.target.value })} InputLabelProps={{ shrink: true }} />
              <TextField fullWidth required label="Celular / WhatsApp" value={v.mobile} onChange={(e) => set({ mobile: e.target.value })} {...phoneFieldProps('mobile')} />
              <TextField fullWidth label="Direccion" value={v.address} onChange={(e) => set({ address: e.target.value })} />
              <TextField fullWidth label="Ciudad" value={v.city} onChange={(e) => set({ city: e.target.value })} />
            </FieldGrid>
            {selectedCustomer && <Alert severity="info">Cliente seleccionado: {selectedCustomer.firstNames || selectedCustomer.name} {selectedCustomer.lastNames}</Alert>}
            <TextField label="Ocupacion" value={v.occupation} onChange={(e) => set({ occupation: e.target.value })} />
            <CreditFormDetailsFields value={v.formDetails} onChange={formDetails => set({ formDetails })} group="person" phoneError={creditPhoneFieldError(duplicatePhones, 'formDetails.workPhone')} />
          </Stack>
        </Paper>

        <Paper component="section" aria-labelledby="credit-product" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Typography id="credit-product" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Producto y crédito</Typography>
            {selectedQuote && quotedItems.length > 1 && <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'white' }}>
              <Typography fontWeight={800} sx={{ mb: 0.75 }}>Artículos de la cotización {selectedQuote.number}</Typography>
              {quotedItems.map((item, index) => <Stack key={`${item.productId}-${index}`} direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={0.5} sx={{ py: 0.5 }}>
                <Typography variant="body2">{index + 1}. {item.productName || products.find((product) => product.id === item.productId)?.name || 'Artículo'}</Typography>
                <Typography variant="body2" fontWeight={700}>{money(item.productPrice)}</Typography>
              </Stack>)}
              <Typography variant="caption" color="text.secondary">
                {selectedQuote.isBundle
                  ? 'Todos los artículos comparten el valor y la cuota inicial de esta solicitud.'
                  : quotedItems.length > 1
                    ? 'Esta cotización compara artículos. Seleccione abajo cuál llevará a la solicitud; su precio, cuota inicial y plazo se cargarán automáticamente.'
                    : 'Los valores del artículo cotizado se cargaron en la solicitud.'}
              </Typography>
            </Paper>}
            <Box sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(210px, 1.6fr) repeat(4, minmax(105px, 1fr))' },
              gap: 1.5
            }}>
              <TextField required select disabled={!!selectedQuote?.isBundle} label={selectedQuote?.isBundle ? 'Artículo principal' : 'Producto principal'} value={v.productId} onChange={(e) => {
                const product = products.find((x) => x.id === e.target.value);
                const quotedItem = quotedItems.find((item) => item.productId === e.target.value);
                set({ productId: e.target.value,
                  motorcycleValue: quotedItem?.productPrice ?? product?.price ?? v.motorcycleValue,
                  downPayment: quotedItem?.downPayment ?? v.downPayment,
                  termMonths: quotedItem?.termMonths ?? v.termMonths,
                  formDetails: selectedQuote ? { ...v.formDetails, ...quoteSaleDetails(selectedQuote, e.target.value, products, quotedItem?.termMonths) } : v.formDetails });
              }}>{selectedQuote
                ? quotedItems.filter((item, index, all) => all.findIndex((candidate) => candidate.productId === item.productId) === index)
                  .map((item) => <MenuItem key={item.productId} value={item.productId}>
                    {item.productName || products.find((product) => product.id === item.productId)?.name || 'Artículo cotizado'} - {money(item.productPrice)}
                  </MenuItem>)
                : availableProducts.map((product) => <MenuItem key={product.id} value={product.id}>{productName(product)} ({product.category}) - {money(product.price)}</MenuItem>)}</TextField>
              <CurrencyField fullWidth label="Ingresos" value={v.monthlyIncome} onChange={amount => set({ monthlyIncome: amount })} />
              <CurrencyField fullWidth label="Cuota inicial" value={v.downPayment} onChange={amount => set({ downPayment: amount })} />
              <TextField fullWidth label="Plazo meses" type="number" value={v.termMonths} onChange={(e) => {
                const termMonths = Number(e.target.value);
                const monthlyPayment = selectedQuote ? quoteSaleDetails(selectedQuote, v.productId, products, termMonths).monthlyPayment : undefined;
                set({ termMonths, formDetails: selectedQuote ? { ...v.formDetails, monthlyPayment: monthlyPayment ?? null } : v.formDetails });
              }} />
              <CurrencyField label="Valor producto" value={v.motorcycleValue} onChange={motorcycleValue => set({ motorcycleValue })} />
            </Box>
            <TextField label="Fecha del primer vencimiento" type="date" value={v.firstDueDate} onChange={(e) => set({ firstDueDate: e.target.value })} InputLabelProps={{ shrink: true }} helperText="Fecha de la primera cuota acordada con el cliente." />
            {selectedQuote && <Typography variant="caption" color="text.secondary">Datos de la cotización precargados abajo. Revise y complete los campos que no estaban disponibles.</Typography>}
            <CreditFormDetailsFields value={v.formDetails} onChange={formDetails => set({ formDetails })} group="sale" appliance={productCategories.some(category => category.quoteAsBundle && category.name.trim().toLowerCase() === selectedProduct?.category?.trim().toLowerCase())} />
          </Stack>
        </Paper>

        <Paper component="section" aria-labelledby="credit-references" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
              <Typography id="credit-references" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Referencias del cliente</Typography>
              <StatusChip label={clientReferencesComplete ? 'Completas' : 'Pendientes'} tone={clientReferencesComplete ? 'success' : 'warning'} />
            </Stack>
            <CreditReferences value={v} onChange={set} phoneFieldProps={phoneFieldProps} />
          </Stack>
        </Paper>

        <Paper component="section" aria-labelledby="credit-codebtors" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={1}>
              <Typography id="credit-codebtors" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Codeudores ({v.coDebtors.length})</Typography>
              <Button startIcon={<Add />} onClick={() => set({ coDebtors: [...v.coDebtors, { ...emptyCoDebtor }] })}>Agregar codeudor</Button>
            </Stack>
            {!v.coDebtors.length && <Typography color="text.secondary">Puede agregar uno o varios codeudores según el caso.</Typography>}
            {v.coDebtors.map((person, index) => <Paper key={person.id ?? index} variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography fontWeight={800}>Codeudor {index + 1}</Typography>
                  <Button color="error" startIcon={<Delete />} onClick={() => {
                    if (!window.confirm('¿Retirar este codeudor? Sus archivos existentes se conservarán en el historial de documentos.')) return;
                    set({ coDebtors: v.coDebtors.filter((_, i) => i !== index) });
                  }}>Retirar</Button>
                </Stack>
                <FieldGrid columns={2}>
                  <TextField required label="Nombre completo" value={person.name} onChange={(e) => updateCoDebtor(index, { name: e.target.value })} />
                  <TextField required label="Identificación" value={person.identification} onChange={(e) => updateCoDebtor(index, { identification: e.target.value })} />
                  <TextField required label="Celular" value={person.mobile} onChange={(e) => updateCoDebtor(index, { mobile: e.target.value })} {...phoneFieldProps(`coDebtors.${index}.mobile`)} />
                  <TextField label="Parentesco / relación" value={person.relationship ?? ''} onChange={(e) => updateCoDebtor(index, { relationship: e.target.value })} />
                  <CurrencyField label="Ingresos mensuales" value={person.monthlyIncome} onChange={monthlyIncome => updateCoDebtor(index, { monthlyIncome })} />
                </FieldGrid>
                <CreditFormDetailsFields value={person.formDetails} onChange={formDetails => updateCoDebtor(index, { formDetails })} group="person" coDebtor phoneError={creditPhoneFieldError(duplicatePhones, `coDebtors.${index}.formDetails.workPhone`)} />
                <Typography component="h3" fontWeight={800}>Referencias del codeudor {index + 1}</Typography>
                <CreditReferences value={person} onChange={(patch) => updateCoDebtor(index, patch)} phoneFieldProps={(path) => phoneFieldProps(`coDebtors.${index}.${path}`)} />
              </Stack>
            </Paper>)}
          </Stack>
        </Paper>

        <Paper component="section" aria-labelledby="credit-notes" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Typography id="credit-notes" className="quoteSectionHeading" tabIndex={-1} component="h2" variant="h6" fontWeight={850}>Observaciones</Typography>
            <FieldGrid>
              <TextField label="Observaciones" value={v.notes} onChange={(e) => set({ notes: e.target.value })} multiline minRows={2} />
            </FieldGrid>
          </Stack>
        </Paper>
      </Stack>;
    }}
  </QuoteDraftPage>;
}

const creditDocumentNames = ['Cédula de ciudadanía', 'Recibo de servicio público', 'Carta laboral', 'Desprendibles de pago', 'Certificado de libertad y tradición', 'Compraventa o escritura', 'Tarjeta de propiedad', 'Sana posesión', 'Extractos bancarios', 'Declaración de renta', 'RUT', 'Certificado de vacunación de ganado', 'Cámara de comercio', 'Registro de hierro', 'Otros'];

function DocumentSummary({ application, onUpdate, onUpload, onDownload, onDelete, onComplete }: {
  application: CreditApplication;
  onComplete: (completed: boolean) => Promise<void>;
  onUpdate: (application: CreditApplication, document: CreditDocument, status: number, patch?: Partial<Pick<CreditDocument, 'expiresAt' | 'notes' | 'rejectionReason'>>) => Promise<void>;
  onUpload: (application: CreditApplication, document: CreditDocument, file: File) => Promise<void>;
  onDownload: (application: CreditApplication, document: CreditDocument) => Promise<void>;
  onDelete: (application: CreditApplication, document: CreditDocument) => Promise<void>;
}) {
  const canValidate = useCanManageCredit();
  const statusOptions = canValidate ? [1, 2, 3, 4] : [1, 2];
  const documentsEditable = ![5, 6, 7, 9].includes(application.status);
  const canChangeFiles = documentsEditable && application.status !== 4;
  const hasRejectedDocuments = application.documents.some((document) => document.status === 4);
  const hasOpenReturn = (application.returnHistory ?? []).some((entry) => !entry.resubmittedAt);
  const [owner, setOwner] = useState('client');
  useEffect(() => setOwner('client'), [application.id]);
  const ownerDocuments = application.documents.filter((document) => owner === 'client' ? !document.coDebtorId : document.coDebtorId === owner);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completionError, setCompletionError] = useState('');
  const [previewDocument, setPreviewDocument] = useState<CreditDocument>();
  const [rejectionTarget, setRejectionTarget] = useState<CreditDocument>();
  const [rejectionCategory, setRejectionCategory] = useState('Ilegible');
  const [rejectionDetail, setRejectionDetail] = useState('');
  const groups = [
    { title: 'Identificación y domicilio', names: creditDocumentNames.slice(0, 2) },
    { title: 'Soportes laborales y financieros', names: [creditDocumentNames[2], creditDocumentNames[3], creditDocumentNames[8], creditDocumentNames[9]] },
    { title: 'Propiedad y actividad económica', names: [...creditDocumentNames.slice(4, 8), ...creditDocumentNames.slice(10, 14)] },
    { title: 'Otros soportes', names: [creditDocumentNames[14]] },
    { title: 'Documentos anteriores conservados', names: ownerDocuments.filter((d) => d.hasFile && !creditDocumentNames.includes(d.name)).map((d) => d.name) }
  ];

  const handleStatus = (document: CreditDocument, status: number) => {
    if (status === 4) {
      setRejectionTarget(document);
      setRejectionCategory('Ilegible');
      setRejectionDetail('');
      return;
    }

    onUpdate(application, document, status);
  };

  return <Stack spacing={1} sx={{ minWidth: 0, width: '100%' }}>
    <Alert severity={application.documentationCompleted ? 'success' : 'info'}>
      {application.documentationCompleted ? 'Documentación completa, confirmada por el responsable.' : 'Los documentos son opcionales. Cargue solamente los necesarios para este caso y confirme cuando el expediente esté completo.'}
      {application.documentationCompletedAt && <Typography variant="caption" display="block">{application.documentationCompletedBy} · {new Date(application.documentationCompletedAt).toLocaleString()}</Typography>}
    </Alert>
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }} justifyContent="space-between">
      <Typography variant="body2">{application.documents.filter((d) => d.hasFile).length} archivos cargados · Sin fechas de vencimiento</Typography>
      <Button variant={application.documentationCompleted ? 'outlined' : 'contained'} disabled={saving || !canChangeFiles || hasRejectedDocuments} onClick={() => setConfirmComplete(true)}>{application.documentationCompleted ? 'Reabrir documentación' : hasOpenReturn ? 'Reenviar correcciones' : 'Documentación completa'}</Button>
    </Stack>
    {hasRejectedDocuments && <Typography variant="caption" color="error">Corrija los documentos rechazados antes de confirmar que la documentación está completa.</Typography>}
    {completionError && <Alert severity="error">{completionError}</Alert>}
    <ConfirmDialog open={confirmComplete} title={application.documentationCompleted ? 'Reabrir documentación' : hasOpenReturn ? 'Reenviar solicitud corregida' : 'Confirmar documentación completa'} text={application.documentationCompleted ? 'La documentación volverá a quedar pendiente de confirmación. No se borrará ningún archivo.' : hasOpenReturn ? 'Confirmo que corregí los puntos devueltos y que recibí los documentos necesarios. Se avisará de nuevo al equipo de crédito.' : 'Confirmo que recibí todos los documentos necesarios para esta solicitud. No es necesario cargar todas las opciones del listado.'} confirmLabel="Confirmar" onClose={() => setConfirmComplete(false)} onConfirm={async () => {
      setSaving(true);
      setCompletionError('');
      try { await onComplete(!application.documentationCompleted); setConfirmComplete(false); }
      catch (err) { setCompletionError(apiError(err)); throw err; }
      finally { setSaving(false); }
    }} />
    <TextField select label="Documentos de" value={owner} onChange={(e) => setOwner(e.target.value)} helperText="Cada persona tiene sus propios archivos. La confirmación de documentación completa corresponde a toda la solicitud.">
      <MenuItem value="client">Cliente: {application.customerName}</MenuItem>
      {(application.coDebtors ?? []).map((person, index) => <MenuItem key={person.id} value={person.id}>Codeudor {index + 1}: {person.name} · {person.identification}{!person.active ? ' (retirado)' : ''}</MenuItem>)}
    </TextField>
    <Typography variant="body2">{ownerDocuments.filter((d) => d.hasFile).length} archivos de esta persona</Typography>
    {groups.filter((group) => group.names.length > 0).map((group) => <Box key={group.title} sx={{ pt: 1.5 }}>
      <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>{group.title}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 1.25 }}>
    {ownerDocuments.filter((document) => group.names.includes(document.name)).map((document) => {
      const availableStatuses = application.status === 4 && canValidate ? [3, 4] : statusOptions;
      const documentStatusOptions = availableStatuses.includes(document.status) ? availableStatuses : [document.status, ...availableStatuses];
      return <Stack key={document.id} spacing={.75} sx={{ p: 1, border: '1px solid #e2e8f0', borderRadius: 1, bgcolor: '#fff' }}>
      <Stack spacing={1}>
        <Stack spacing={.4} sx={{ minWidth: 0 }}>
          <Stack direction="row" gap={.5} flexWrap="wrap">
            <Typography variant="body2" fontWeight={800} sx={{ width: '100%', overflowWrap: 'break-word' }}>{document.name}</Typography>
            <Chip size="small" label={document.status === 1 ? 'Sin cargar (opcional)' : documentStatus(document.status)} color={document.status === 3 ? 'success' : document.status === 4 ? 'error' : undefined} variant={document.status === 1 ? 'outlined' : 'filled'} />
          </Stack>
          {document.hasFile && <Typography variant="caption" color="text.secondary" noWrap>{document.fileName}</Typography>}
          {document.rejectionReason && <Typography variant="caption" color="error">Motivo: {document.rejectionReason}</Typography>}
          {document.validatedBy && <Typography variant="caption" color="success.main">Validado por {document.validatedBy}</Typography>}
        </Stack>
        <Stack direction="row" alignItems="center" gap={.5} flexWrap="wrap">
          <Tooltip title="Subir documento">
            <IconButton component="label" size="small" disabled={!canChangeFiles} color={document.hasFile ? 'success' : 'primary'}>
              <UploadFile fontSize="small" />
              <input hidden type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,image/*" onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(application, document, file);
                e.currentTarget.value = '';
              }} />
            </IconButton>
          </Tooltip>
          {document.hasFile && <Button size="small" startIcon={<Visibility fontSize="small" />}
            aria-label={`Ver documento: ${document.name}`} onClick={() => setPreviewDocument(document)}>
            Ver
          </Button>}
          {document.hasFile && <Tooltip title="Descargar documento">
            <IconButton size="small" onClick={() => onDownload(application, document)}>
              <Download fontSize="small" />
            </IconButton>
          </Tooltip>}
          {document.hasFile && <Tooltip title="Eliminar archivo">
            <IconButton size="small" color="error" disabled={!canChangeFiles || (document.status === 4 && !canValidate)} onClick={() => onDelete(application, document)}>
              <Delete fontSize="small" />
            </IconButton>
          </Tooltip>}
          <TextField select size="small" value={document.status} disabled={!documentsEditable || (!canValidate && (document.status === 4 || application.status === 4))} onChange={(e) => handleStatus(document, Number(e.target.value))} sx={{ width: 126 }} helperText={document.status === 4 && !canValidate ? 'Cargue un archivo nuevo' : !canValidate ? 'Sin validar' : undefined}>
            {documentStatusOptions.map((status) => <MenuItem key={status} value={status}>{documentStatus(status)}</MenuItem>)}
          </TextField>
        </Stack>
      </Stack>
    </Stack>;
    })}
      </Box>
    </Box>)}
    {previewDocument && <CreditDocumentPreviewDialog key={previewDocument.id} applicationId={application.id}
      attachment={previewDocument} onClose={() => setPreviewDocument(undefined)} />}
    <Dialog open={Boolean(rejectionTarget)} onClose={() => setRejectionTarget(undefined)} fullWidth maxWidth="sm">
      <DialogTitle>Devolver documento al vendedor</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2">{rejectionTarget?.name}</Typography>
          <TextField select fullWidth label="Motivo" value={rejectionCategory} onChange={(event) => setRejectionCategory(event.target.value)}>
            {['Ilegible', 'Documento incorrecto', 'Incompleto', 'Faltante', 'Datos no coinciden', 'Otro'].map((reason) => <MenuItem key={reason} value={reason}>{reason}</MenuItem>)}
          </TextField>
          <TextField fullWidth multiline minRows={3} label="Detalle de la corrección" value={rejectionDetail} onChange={(event) => setRejectionDetail(event.target.value)} inputProps={{ maxLength: 450 }} helperText="Indique qué debe enviar o corregir el vendedor." />
          <Alert severity="info">La solicitud volverá a Documentos pendientes y se avisará al vendedor responsable.</Alert>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setRejectionTarget(undefined)}>Cancelar</Button>
        <Button variant="contained" disabled={!rejectionTarget || (rejectionCategory === 'Otro' && !rejectionDetail.trim())} onClick={() => {
          if (!rejectionTarget) return;
          const reason = `${rejectionCategory}${rejectionDetail.trim() ? `: ${rejectionDetail.trim()}` : ''}`;
          void onUpdate(application, rejectionTarget, 4, { rejectionReason: reason });
          setRejectionTarget(undefined);
        }}>Devolver y avisar</Button>
      </DialogActions>
    </Dialog>
  </Stack>;
}

function LeadDialog({ form, onClose, onSave }: DialogProps<Lead, typeof emptyLead>) {
  const initial = form.item ? {
    firstNames: form.item.firstNames || form.item.name,
    lastNames: form.item.lastNames ?? '',
    firstName: form.item.firstName || (form.item.firstNames || form.item.name).split(' ')[0] || '',
    middleName: form.item.middleName ?? (form.item.firstNames || '').split(' ').slice(1).join(' '),
    lastName: form.item.lastName || (form.item.lastNames || '').split(' ')[0] || '',
    secondLastName: form.item.secondLastName ?? (form.item.lastNames || '').split(' ').slice(1).join(' '),
    email: form.item.email,
    phone: form.item.phone ?? '',
    source: form.item.source,
    rating: form.item.rating
  } : emptyLead;
  return <RecordFormPage title={form.item ? 'Editar prospecto' : 'Nuevo prospecto'} open={form.open} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'lead-name', label: 'Datos personales' }, { id: 'lead-contact', label: 'Contacto' }, { id: 'lead-source', label: 'Origen' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <RecordFormSection id="lead-name" title="Datos personales">
      <FieldGrid>
        <TextField fullWidth required label="Primer nombre" value={v.firstName} onChange={(e) => set({ firstName: e.target.value, firstNames: fullFirstNames(e.target.value, v.middleName) })} />
        <TextField fullWidth label="Segundo nombre" value={v.middleName} onChange={(e) => set({ middleName: e.target.value, firstNames: fullFirstNames(v.firstName, e.target.value) })} />
      </FieldGrid>
      <FieldGrid>
        <TextField fullWidth required label="Primer apellido" value={v.lastName} onChange={(e) => set({ lastName: e.target.value, lastNames: fullLastNames(e.target.value, v.secondLastName) })} />
        <TextField fullWidth label="Segundo apellido" value={v.secondLastName} onChange={(e) => set({ secondLastName: e.target.value, lastNames: fullLastNames(v.lastName, e.target.value) })} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="lead-contact" title="Contacto">
      <FieldGrid>
      <TextField required label="Email" value={v.email} onChange={(e) => set({ email: e.target.value })} />
      <TextField label="Telefono" value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="lead-source" title="Origen y calificación">
      <FieldGrid>
      <TextField required label="Fuente" value={v.source} onChange={(e) => set({ source: e.target.value })} />
      <TextField select label="Calificacion" value={v.rating} onChange={(e) => set({ rating: Number(e.target.value) })}>{[1, 2, 3].map((x) => <MenuItem key={x} value={x}>{ratingLabel(x)}</MenuItem>)}</TextField>
      </FieldGrid>
      </RecordFormSection>
    </Stack>}
  </RecordFormPage>;
}

function DealDialog({ form, stages, customers, defaultStageId, onClose, onSave }: DialogProps<Deal, typeof emptyDeal> & { stages: DealStage[]; customers: Customer[]; defaultStageId: string }) {
  const initial = form.item ? {
    title: form.item.title,
    customerId: form.item.customerId ?? '',
    stageId: form.item.stageId,
    value: form.item.value,
    closeProbability: form.item.closeProbability,
    estimatedCloseDate: form.item.estimatedCloseDate.slice(0, 10),
    status: form.item.status
  } : { ...emptyDeal, stageId: defaultStageId };
  return <RecordFormPage title={form.item ? 'Editar venta' : 'Nueva venta'} open={form.open} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'deal-customer', label: 'Cliente' }, { id: 'deal-terms', label: 'Condiciones' }, { id: 'deal-progress', label: 'Avance' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <RecordFormSection id="deal-customer" title="Cliente y producto">
      <FieldGrid>
      <TextField required label="Cliente y producto" placeholder="Juan Perez - AKT NKD 125 a credito" value={v.title} onChange={(e) => set({ title: e.target.value })} />
      <TextField select label="Cliente" value={v.customerId} onChange={(e) => set({ customerId: e.target.value })}><MenuItem value="">Sin cliente</MenuItem>{customers.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="deal-terms" title="Condiciones comerciales">
      <FieldGrid>
      <CurrencyField label="Valor del producto / credito" value={v.value} onChange={amount => set({ value: amount })} />
      <TextField label="Probabilidad" type="number" value={v.closeProbability} onChange={(e) => set({ closeProbability: Number(e.target.value) })} />
      <TextField label="Fecha estimada" type="date" value={v.estimatedCloseDate} onChange={(e) => set({ estimatedCloseDate: e.target.value })} InputLabelProps={{ shrink: true }} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="deal-progress" title="Avance">
      <FieldGrid>
      <TextField required select label="Etapa" value={v.stageId} onChange={(e) => set({ stageId: e.target.value })}>{stages.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>
      <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })}>{[1, 2, 3].map((x) => <MenuItem key={x} value={x}>{dealStatus(x)}</MenuItem>)}</TextField>
      </FieldGrid>
      </RecordFormSection>
    </Stack>}
  </RecordFormPage>;
}

function StageDialog({ form, onClose, onSave }: DialogProps<DealStage, { name: string; order: number; defaultProbability: number; active: boolean }>) {
  const initial = form.item ? { name: form.item.name, order: form.item.order, defaultProbability: form.item.defaultProbability, active: form.item.active } : { name: '', order: 1, defaultProbability: 10, active: true };
  return <RecordFormPage title={form.item ? 'Editar etapa' : 'Nueva etapa'} open={form.open} initial={initial} onClose={onClose} onSave={onSave}>
    {(v, set) => <FieldGrid>
      <TextField required label="Nombre" value={v.name} onChange={(e) => set({ name: e.target.value })} />
      <TextField label="Orden" type="number" value={v.order} onChange={(e) => set({ order: Number(e.target.value) })} />
      <TextField label="Probabilidad pred." type="number" value={v.defaultProbability} onChange={(e) => set({ defaultProbability: Number(e.target.value) })} />
      <TextField select label="Activa" value={String(v.active)} onChange={(e) => set({ active: e.target.value === 'true' })}><MenuItem value="true">Si</MenuItem><MenuItem value="false">No</MenuItem></TextField>
    </FieldGrid>}
  </RecordFormPage>;
}

function ActivityDialog({ form, customers, deals, onClose, onSave }: DialogProps<Activity, typeof emptyActivity> & { customers: Customer[]; deals: Deal[] }) {
  const initial = form.item ? {
    title: form.item.title,
    description: form.item.description ?? '',
    type: form.item.type,
    status: form.item.status,
    scheduledAt: toInputDateTime(form.item.scheduledAt),
    reminderAt: form.item.reminderAt ? toInputDateTime(form.item.reminderAt) : '',
    customerId: form.item.customerId ?? '',
    dealId: form.item.dealId ?? '',
    assignedUserId: form.item.assignedUserId ?? ''
  } : emptyActivity;
  return <RecordFormPage title={form.item?.id ? 'Editar actividad' : form.item ? 'Nuevo seguimiento' : 'Nueva actividad'} open={form.open} initial={initial} onClose={onClose} onSave={onSave}
    sections={[{ id: 'activity-details', label: 'Actividad' }, { id: 'activity-time', label: 'Agenda' }, { id: 'activity-links', label: 'Vínculos' }]}>
    {(v, set) => <Stack spacing={2.5}>
      <RecordFormSection id="activity-details" title="Datos de la actividad">
      <TextField required label="Titulo" value={v.title} onChange={(e) => set({ title: e.target.value })} />
      <TextField label="Descripcion" value={v.description} onChange={(e) => set({ description: e.target.value })} multiline minRows={2} />
      <FieldGrid>
      <TextField select label="Tipo" value={v.type} onChange={(e) => set({ type: Number(e.target.value) })}>{[1, 2, 3].map((x) => <MenuItem key={x} value={x}>{typeLabel(x)}</MenuItem>)}</TextField>
      <TextField select label="Estado" value={v.status} onChange={(e) => set({ status: Number(e.target.value) })}>{[1, 2, 3, 4].map((x) => <MenuItem key={x} value={x}>{activityStatus(x)}</MenuItem>)}</TextField>
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="activity-time" title="Agenda y recordatorio">
      <FieldGrid>
      <TextField label="Fecha programada" type="datetime-local" value={v.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} InputLabelProps={{ shrink: true }} />
      <TextField label="Recordatorio" type="datetime-local" value={v.reminderAt} onChange={(e) => set({ reminderAt: e.target.value })} InputLabelProps={{ shrink: true }} />
      </FieldGrid>
      </RecordFormSection>
      <RecordFormSection id="activity-links" title="Cliente y negocio asociados">
      <FieldGrid>
      <TextField select label="Cliente" value={v.customerId} onChange={(e) => set({ customerId: e.target.value })}><MenuItem value="">Sin cliente</MenuItem>{customers.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>
      <TextField select label="Negocio" value={v.dealId} onChange={(e) => set({ dealId: e.target.value })}><MenuItem value="">Sin negocio</MenuItem>{deals.map((x) => <MenuItem key={x.id} value={x.id}>{x.title}</MenuItem>)}</TextField>
      </FieldGrid>
      </RecordFormSection>
    </Stack>}
  </RecordFormPage>;
}

function RescheduleActivityDialog({ activity, onClose, onSave }: { activity?: Activity; onClose: () => void; onSave: (scheduledAt: string) => Promise<void> }) {
  const muiTheme = useTheme();
  const fullScreen = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('09:00');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const scheduledAt = dateValue && timeValue ? `${dateValue}T${timeValue}` : '';
  const timeOptions = useMemo(() => commonActivityTimes(timeValue), [timeValue]);

  useEffect(() => {
    if (activity) {
      const parts = splitInputDateTime(toInputDateTime(activity.scheduledAt));
      setDateValue(parts.date);
      setTimeValue(parts.time);
      setError('');
    }
  }, [activity]);

  const setQuickDate = (days: number) => setDateValue(addDaysInputDate(days));

  const save = async () => {
    if (!scheduledAt) {
      setError('Seleccione la nueva fecha y hora.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(scheduledAt);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return <Dialog open={!!activity} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={fullScreen}>
    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
      Reprogramar actividad
      <IconButton onClick={onClose} disabled={saving}><Close /></IconButton>
    </DialogTitle>
    <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <Box>
          <Typography fontWeight={800}>{activity?.title}</Typography>
          <Typography color="text.secondary" fontSize={13}>{activity?.customerName ?? 'Sin cliente asociado'}</Typography>
        </Box>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button size="small" variant={dateValue === addDaysInputDate(0) ? 'contained' : 'outlined'} onClick={() => setQuickDate(0)}>Hoy</Button>
          <Button size="small" variant={dateValue === addDaysInputDate(1) ? 'contained' : 'outlined'} onClick={() => setQuickDate(1)}>Manana</Button>
          <Button size="small" variant={dateValue === addDaysInputDate(2) ? 'contained' : 'outlined'} onClick={() => setQuickDate(2)}>En 2 dias</Button>
          <Button size="small" variant={dateValue === addDaysInputDate(7) ? 'contained' : 'outlined'} onClick={() => setQuickDate(7)}>Proxima semana</Button>
        </Stack>
        <FieldGrid columns={2}>
          <TextField
            label="Fecha"
            type="date"
            value={dateValue}
            onChange={(event) => setDateValue(event.target.value)}
            InputLabelProps={{ shrink: true }}
            fullWidth
            required
          />
          <TextField select label="Hora" value={timeValue} onChange={(event) => setTimeValue(event.target.value)} fullWidth required>
            {timeOptions.map((time) => <MenuItem key={time} value={time}>{formatTimeLabel(time)}</MenuItem>)}
          </TextField>
        </FieldGrid>
        {scheduledAt && <Paper variant="outlined" sx={{ p: 1.5, bgcolor: uiSoft }}>
          <Typography variant="caption" color="text.secondary">Nueva programacion</Typography>
          <Typography fontWeight={800}>{formatLocalDateTime(scheduledAt)}</Typography>
        </Paper>}
        {activity?.reminderAt && <Alert severity="info">El recordatorio se conservara con la misma anticipacion.</Alert>}
      </Stack>
    </DialogContent>
    <DialogActions sx={{ px: { xs: 2, sm: 3 }, pb: 2, flexWrap: 'wrap' }}>
      <Button onClick={onClose} disabled={saving}>Cancelar</Button>
      <Button variant="contained" onClick={save} disabled={saving}>{saving ? 'Guardando...' : 'Reprogramar'}</Button>
    </DialogActions>
  </Dialog>;
}

type DialogProps<TItem, TPayload> = { form: FormMode<TItem>; onClose: () => void; onSave: (payload: TPayload) => Promise<void> };

function FieldGrid({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 | 4 }) {
  const tabletColumns = Math.min(columns, 2);
  return <Box sx={{
    display: 'grid',
    gridTemplateColumns: {
      xs: '1fr',
      sm: `repeat(${tabletColumns}, minmax(0, 1fr))`,
      lg: `repeat(${columns}, minmax(0, 1fr))`
    },
    gap: { xs: 1.35, sm: 1.75 },
    width: '100%',
    '& > *': { minWidth: 0 }
  }}>{children}</Box>;
}

function SectionTitle({ title }: { title: string }) {
  return <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1.5, mb: -.25 }}>
    <Box sx={{ width: 8, height: 24, borderRadius: 999, bgcolor: uiAccent }} />
    <Typography variant="subtitle2" fontWeight={900} color="#0f172a" sx={{ textTransform: 'uppercase', fontSize: 12, letterSpacing: 0 }}>{title}</Typography>
  </Stack>;
}

function FormDialog<T extends Record<string, unknown>>({ title, open, initial, children, onClose, onSave, maxWidth = 'md' }: { title: string; open: boolean; initial: T; children: (value: T, set: (patch: Partial<T>) => void, controls: { saving: boolean; reset: (value: T) => void }) => ReactNode; onClose: () => void; onSave: (payload: T) => Promise<void>; maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' }) {
  const muiTheme = useTheme();
  const fullScreen = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saveGuard] = useState(() => ({ active: false }));

  useEffect(() => {
    if (open) {
      setValue(initial);
      setError('');
    }
  }, [open, JSON.stringify(initial)]);

  const save = async () => {
    if (saveGuard.active) return;
    saveGuard.active = true;
    setSaving(true);
    setError('');
    try {
      await onSave(value);
    } catch (err) {
      setError(apiError(err));
    } finally {
      saveGuard.active = false;
      setSaving(false);
    }
  };

  return <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth={maxWidth} fullScreen={fullScreen} scroll="paper" sx={{ '& .MuiDialog-paper': { m: { xs: 0, sm: 2 }, width: { xs: '100%', sm: 'calc(100% - 32px)' }, overflowX: 'hidden' } }}>
    <DialogTitle sx={{ p: 0 }}>
      <Box sx={{ px: { xs: 2, sm: 3 }, py: 2, color: '#fff', background: uiHeroGradient }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.5}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" fontWeight={900} sx={{ color: '#fff', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{title}</Typography>
            <Typography fontSize={13} component="span" sx={{ display: 'block', color: uiHeroText, mt: .35 }}>Completa la información y guarda los cambios.</Typography>
          </Box>
          <IconButton aria-label="Cerrar formulario" onClick={onClose} disabled={saving} sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,.12)', '&:hover': { bgcolor: 'rgba(255,255,255,.2)' }, '&.Mui-focusVisible': { outlineColor: uiAccent } }}><Close /></IconButton>
        </Stack>
      </Box>
    </DialogTitle>
    <DialogContent sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.5, sm: 2.25 }, bgcolor: uiPage, overflowX: 'hidden' }}>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, bgcolor: uiSurface, borderColor: uiBorder, minWidth: 0, overflowX: 'hidden' }}>
        <Stack spacing={1.75}>{error && <Alert severity="error">{error}</Alert>}{children(value, (patch) => setValue((prev) => ({ ...prev, ...patch })), { saving, reset: (next) => { if (!saveGuard.active) { setValue(next); setError(''); } } })}</Stack>
      </Paper>
    </DialogContent>
    <DialogActions disableSpacing sx={{ px: { xs: 2, sm: 3 }, py: 1.5, flexWrap: 'wrap', bgcolor: uiSurface, gap: 1, '& .MuiButton-root': { flex: { xs: '1 0 auto', sm: '0 0 auto' } } }}>
      <Button onClick={onClose} disabled={saving} variant="outlined">Cancelar</Button>
      <Button variant="contained" onClick={save} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
    </DialogActions>
  </Dialog>;
}

function ConfirmDialog({ open, title, text, onClose, onConfirm, confirmLabel = 'Eliminar' }: { open: boolean; title: string; text: string; onClose: () => void; onConfirm: () => Promise<void>; confirmLabel?: string }) {
  const muiTheme = useTheme();
  const fullScreen = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const confirm = async () => {
    setLoading(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };
  return <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="xs" fullScreen={fullScreen}>
    <DialogTitle>{title}</DialogTitle>
    <DialogContent><Stack spacing={2}>{error && <Alert severity="error">{error}</Alert>}<Typography>{text}</Typography></Stack></DialogContent>
    <DialogActions sx={{ flexWrap: 'wrap' }}><Button onClick={onClose} disabled={loading}>Cancelar</Button><Button color="error" variant="contained" onClick={confirm} disabled={loading}>{confirmLabel}</Button></DialogActions>
  </Dialog>;
}

function EntityTable({ headers, rows, empty, compact = false }: { headers: string[]; rows: ReactNode[][]; empty: string; compact?: boolean }) {
  return <Card sx={{ width: '100%', overflow: 'hidden' }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" gap={1} sx={{ px: 1.5, py: 1, bgcolor: uiSoft, borderBottom: `1px solid ${uiBorder}` }}>
      <Typography fontWeight={800} fontSize={13}>{rows.length} registro{rows.length === 1 ? '' : 's'}</Typography>
      <Typography color="text.secondary" fontSize={12}>Desliza para ver más columnas.</Typography>
    </Stack>
    <TableContainer className="responsiveTableScroll" role="region" tabIndex={0} aria-label="Tabla de registros" sx={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <Table size="small" sx={{
        minWidth: tableMinWidth(headers, compact),
        tableLayout: 'fixed',
        borderCollapse: 'separate',
        borderSpacing: 0,
        '& .MuiTableHead-root .MuiTableCell-root': { fontSize: compact ? 11.5 : 12, bgcolor: uiTint, color: uiNavy },
        ...(compact ? {
          '& .MuiTableCell-root': { borderColor: uiBorder, fontSize: 12.25 },
          '& .MuiChip-root': { height: 22, fontSize: 11.25 },
          '& .MuiIconButton-root': { p: .45 },
          '& .MuiSvgIcon-root': { fontSize: 18 }
        } : {
          '& .MuiTableCell-root': { borderColor: uiBorder },
          '& .MuiChip-root': { height: 24, fontSize: 11.5 },
          '& .MuiIconButton-root': { p: .55 },
          '& .MuiSvgIcon-root': { fontSize: 18 }
        })
      }}>
        <TableHead><TableRow>{headers.map((h, index) => <TableCell key={h} sx={{ ...tableColumnSx(h, compact), whiteSpace: 'nowrap', fontWeight: 900, py: compact ? .75 : .95, pl: index === 0 ? 2 : undefined }}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody>{rows.length ? rows.map((row, i) => <TableRow key={i} sx={{ bgcolor: i % 2 === 0 ? uiSurface : uiSoft, '&:hover, &:focus-within': { bgcolor: uiTint } }}>{row.map((c, j) => <TableCell key={j} sx={{ ...tableColumnSx(headers[j], compact), verticalAlign: 'middle', py: compact ? .55 : .85, pl: j === 0 ? 2 : undefined }}>{c ?? '-'}</TableCell>)}</TableRow>) : <TableRow><TableCell colSpan={headers.length}><EmptyState text={empty} /></TableCell></TableRow>}</TableBody>
      </Table>
    </TableContainer>
  </Card>;
}

function ReportTable({ headers, rows, empty }: { headers: string[]; rows: ReactNode[][]; empty: string }) {
  return <TableContainer className="responsiveTableScroll" sx={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', border: `1px solid ${uiBorder}`, borderRadius: 2, bgcolor: '#fff', boxShadow: '0 10px 28px rgba(15, 23, 42, .045)' }}>
    <Table size="small" sx={{ minWidth: headers.length > 8 ? 1150 : 560, borderCollapse: 'separate', borderSpacing: 0 }}>
      <TableHead><TableRow>{headers.map((h) => <TableCell key={h} sx={{ whiteSpace: 'nowrap', py: .9 }}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>{rows.length ? rows.map((row, i) => <TableRow key={i} sx={{ bgcolor: i % 2 === 0 ? uiSurface : uiSoft, '&:hover, &:focus-within': { bgcolor: uiTint } }}>{row.map((c, j) => <TableCell key={j} sx={{ verticalAlign: 'top', py: .85 }}>{c ?? '-'}</TableCell>)}</TableRow>) : <TableRow><TableCell colSpan={headers.length}><EmptyState text={empty} /></TableCell></TableRow>}</TableBody>
    </Table>
  </TableContainer>;
}

function tableMinWidth(headers: string[], compact = false) {
  if (headers.includes('Pendientes')) return compact ? 980 : 1120;
  if (headers.includes('Gestion')) return 1180;
  if (headers.includes('Caracteristicas') && headers.includes('Fotos')) return compact ? 1360 : 1520;
  return headers.includes('Plantillas') ? 1760 : 760;
}

function tableColumnSx(header: string, compact = false) {
  const widths: Record<string, number> = {
    Solicitud: compact ? 132 : 170,
    Identificacion: 150,
    Numero: 150,
    Nombre: 240,
    Usuario: 190,
    Email: 260,
    Empresa: 210,
    Roles: 150,
    Cliente: compact ? 250 : 220,
    Credito: compact ? 280 : 260,
    Producto: compact ? 235 : 220,
    Fotos: compact ? 90 : 180,
    Categoria: compact ? 140 : 180,
    Marca: compact ? 120 : 180,
    Referencia: compact ? 150 : 180,
    Caracteristicas: compact ? 210 : 180,
    Cargos: compact ? 130 : 180,
    Precio: compact ? 130 : 180,
    Ciudad: 150,
    Estado: compact ? 112 : 150,
    Pendientes: compact ? 205 : 250,
    Gestion: 560,
    Ingresos: 130,
    Codeudor: 170,
    Referencias: 210,
    Documentos: 410,
    Aprobacion: 220,
    Plantillas: 170,
    Acciones: compact ? 120 : 165
  };
  return {
    width: widths[header] ?? 180,
    minWidth: widths[header] ?? 180,
    maxWidth: widths[header] ?? 260,
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  };
}

function AiAnalysisDialog({ analysis, phone, onClose }: { analysis?: CustomerAiAnalysis; phone?: string; onClose: () => void }) {
  const muiTheme = useTheme();
  const fullScreen = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    setMessage(analysis?.whatsappMessage ?? '');
    setCopied(false);
  }, [analysis?.whatsappMessage]);
  const sendMessage = async () => {
    const outgoingMessage = message.trim();
    if (!outgoingMessage) return;
    if (phone) {
      window.open(whatsappUrl(phone, outgoingMessage), '_blank', 'noopener,noreferrer');
    }
    await navigator.clipboard?.writeText(outgoingMessage).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return <Dialog open={!!analysis} onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen} scroll="paper" sx={{ '& .MuiDialog-paper': { m: { xs: 0, sm: 2 }, width: { xs: '100%', sm: 'calc(100% - 32px)' } } }}>
    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
      Analisis comercial con IA
      <IconButton onClick={onClose}><Close /></IconButton>
    </DialogTitle>
    <DialogContent>
      {analysis && <Stack spacing={2} sx={{ pt: 1 }}>
        <Alert severity={analysis.riskLevel === 'Alto' ? 'error' : analysis.riskLevel === 'Medio' ? 'warning' : 'success'}>
          Prioridad {analysis.priority} - Riesgo {analysis.riskLevel}
        </Alert>
        <Box>
          <SectionTitle title="Resumen del caso" />
          <Typography>{analysis.summary}</Typography>
        </Box>
        <Box>
          <SectionTitle title="Pendientes" />
          <Stack component="ul" sx={{ pl: 2, my: .5 }}>{analysis.pendingItems.map((item) => <Typography component="li" key={item}>{item}</Typography>)}</Stack>
        </Box>
        <Box>
          <SectionTitle title="Siguiente mejor accion" />
          <Typography>{analysis.nextBestAction}</Typography>
        </Box>
        <Box>
          <SectionTitle title="Mensaje sugerido para WhatsApp" />
          <TextField
            fullWidth
            multiline
            minRows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            helperText="Puede ajustar el texto antes de enviarlo por WhatsApp."
          />
        </Box>
        <Box>
          <SectionTitle title="Senales usadas" />
          <Stack component="ul" sx={{ pl: 2, my: .5 }}>{analysis.signals.map((item) => <Typography component="li" key={item}>{item}</Typography>)}</Stack>
        </Box>
      </Stack>}
    </DialogContent>
    <DialogActions sx={{ flexWrap: 'wrap', gap: 1, '& .MuiButton-root': { width: { xs: '100%', sm: 'auto' } } }}>
      <Button onClick={onClose}>Cerrar</Button>
      <Button variant="contained" startIcon={<WhatsApp />} onClick={sendMessage} disabled={!message.trim()}>
        {phone ? 'Enviar por WhatsApp' : copied ? 'Copiado' : 'Copiar mensaje'}
      </Button>
    </DialogActions>
  </Dialog>;
}

function Actions({ onView, onEdit, onDelete, onConvert, onDownload, onActivity, onWhatsapp, onAi, onStart, onComplete, onReschedule, onCancel, compact }: { onView?: () => void; onEdit?: () => void; onDelete?: () => void; onConvert?: () => void; onDownload?: () => void; onActivity?: () => void; onWhatsapp?: () => void; onAi?: () => void; onStart?: () => void; onComplete?: () => void; onReschedule?: () => void; onCancel?: () => void; compact?: boolean }) {
  const actionSx = {
    width: compact ? 28 : 30,
    height: compact ? 28 : 30,
    bgcolor: '#fff',
    border: `1px solid ${uiBorder}`,
    boxShadow: '0 5px 12px rgba(15, 23, 42, .06)',
    '&:hover': { bgcolor: uiTint, borderColor: uiTintBorder }
  };
  return <Stack direction="row" gap={compact ? .45 : .55} sx={{ mt: compact ? .75 : 0, flexWrap: 'wrap', alignItems: 'center' }}>
    {onView && <Tooltip title="Ver cliente 360"><IconButton size="small" onClick={onView} sx={actionSx}><Visibility fontSize="small" /></IconButton></Tooltip>}
    {onAi && <Tooltip title="Analizar con IA"><IconButton size="small" color="primary" onClick={onAi} sx={actionSx}><AutoAwesome fontSize="small" /></IconButton></Tooltip>}
    {onWhatsapp && <Tooltip title="Abrir WhatsApp"><IconButton size="small" onClick={onWhatsapp} sx={actionSx}><WhatsApp fontSize="small" /></IconButton></Tooltip>}
    {onActivity && <Tooltip title="Registrar actividad"><IconButton size="small" onClick={onActivity} sx={actionSx}><AddTask fontSize="small" /></IconButton></Tooltip>}
    {onStart && <Tooltip title="Marcar en proceso"><IconButton size="small" onClick={onStart} sx={actionSx}><SyncAlt fontSize="small" /></IconButton></Tooltip>}
    {onComplete && <Tooltip title="Completar"><IconButton size="small" color="success" onClick={onComplete} sx={actionSx}><CheckCircle fontSize="small" /></IconButton></Tooltip>}
    {onReschedule && <Tooltip title="Reprogramar"><IconButton size="small" onClick={onReschedule} sx={actionSx}><EventNote fontSize="small" /></IconButton></Tooltip>}
    {onCancel && <Tooltip title="Cancelar"><IconButton size="small" color="warning" onClick={onCancel} sx={actionSx}><Close fontSize="small" /></IconButton></Tooltip>}
    {onEdit && <Tooltip title="Editar"><IconButton size="small" onClick={onEdit} sx={actionSx}><Edit fontSize="small" /></IconButton></Tooltip>}
    {onConvert && <Tooltip title="Convertir a cliente"><IconButton size="small" onClick={onConvert} sx={actionSx}><SyncAlt fontSize="small" /></IconButton></Tooltip>}
    {onDownload && <Tooltip title="Descargar PDF"><IconButton size="small" onClick={onDownload} sx={actionSx}><Download fontSize="small" /></IconButton></Tooltip>}
    {onDelete && <Tooltip title="Eliminar"><IconButton size="small" color="error" onClick={onDelete} sx={{ ...actionSx, '&:hover': { bgcolor: '#fef2f2', borderColor: '#fecaca' } }}><Delete fontSize="small" /></IconButton></Tooltip>}
  </Stack>;
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return <Card sx={{ height: '100%', position: 'relative', borderTop: `3px solid ${uiPrimary}` }}>
    <CardContent>
      <Typography color="text.secondary" fontSize={13} fontWeight={700}>{label}</Typography>
      <Typography variant="h5" fontWeight={900} sx={{ overflowWrap: 'anywhere', mt: .5 }}>{value}</Typography>
    </CardContent>
  </Card>;
}

function Row({ primary, secondary }: { primary: string; secondary: string }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} gap={.5} justifyContent="space-between" sx={{ py: 1, borderBottom: `1px solid ${uiBorder}` }}><Typography sx={{ overflowWrap: 'anywhere' }}>{primary}</Typography><Typography color="text.secondary" sx={{ flexShrink: 0 }}>{secondary}</Typography></Stack>;
}

function InfoLine({ label, value }: { label: string; value: ReactNode }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} justifyContent="space-between" sx={{ py: .75, borderBottom: `1px solid ${uiBorder}` }}>
    <Typography variant="body2" color="text.secondary">{label}</Typography>
    <Typography fontWeight={800} textAlign={{ xs: 'left', sm: 'right' }} sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
  </Stack>;
}

function EmptyState({ text }: { text: string }) {
  return <Box sx={{ py: 3, px: 2, textAlign: 'center' }}>
    <Typography color="text.secondary" fontWeight={800}>{text}</Typography>
  </Box>;
}

function StatusBar({ loading, error }: { loading?: boolean; error?: string }) {
  return <>{loading && <LinearProgress sx={{ borderRadius: 999 }} />}{error && <Alert severity="error">{error}</Alert>}</>;
}

function StatusChip({ label, tone, flash = false }: { label: string; tone: keyof typeof statusColors; flash?: boolean }) {
  const colors = statusColors[tone];
  return <Chip size="small" label={label} variant="outlined" className={flash ? 'creditStatusFlash' : undefined} sx={{ bgcolor: colors.bg, color: colors.fg, borderColor: colors.border, fontWeight: 900, '& .MuiChip-label': { px: 1 } }} />;
}

function isCreditReturned({ status, returnedAt, documentationCompletedAt }: CreditApplication) {
  return status === 2 && Boolean(returnedAt && (!documentationCompletedAt || new Date(returnedAt).getTime() > new Date(documentationCompletedAt).getTime()));
}

function CreditStatusChip({ application, flash }: { application: CreditApplication; flash?: boolean }) {
  const returned = isCreditReturned(application);
  return <StatusChip label={returned ? 'Devuelta al vendedor' : creditStatus(application.status)}
    tone={returned ? 'returned' : creditTone(application.status)} flash={flash} />;
}

function useRecentlyChangedCreditStatuses(applications: CreditApplication[], loading: boolean) {
  const previous = useRef(new Map<string, string>());
  const initialized = useRef(false);
  const timers = useRef(new Map<string, number>());
  const [flashing, setFlashing] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (loading) return;
    const current = new Map(applications.map((application) => [application.id, `${application.status}:${application.documentationCompleted}`]));
    if (initialized.current) {
      for (const [id, value] of current) {
        if (previous.current.get(id) === value) continue;
        setFlashing((old) => new Set(old).add(id));
        window.clearTimeout(timers.current.get(id));
        timers.current.set(id, window.setTimeout(() => {
          setFlashing((old) => { const next = new Set(old); next.delete(id); return next; });
          timers.current.delete(id);
        }, 3600));
      }
    }
    previous.current = current;
    initialized.current = true;
  }, [applications, loading]);

  useEffect(() => () => { for (const timer of timers.current.values()) window.clearTimeout(timer); }, []);
  return flashing;
}

function Notice({ notice, onClose }: { notice?: Notice; onClose: () => void }) {
  return <Snackbar open={!!notice} autoHideDuration={3600} onClose={onClose} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>{notice ? <Alert severity={notice.type} onClose={onClose}>{notice.text}</Alert> : undefined}</Snackbar>;
}

function useResource<T>(url: string, fallback?: T) {
  const [data, setData] = useState<T | undefined>(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    if (!url) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const response = await api.get<T>(url);
      setData(response.data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => { reload(); }, [reload]);
  return { data, setData, loading, error, reload };
}

function useLiveCreditApplications(setRows: Dispatch<SetStateAction<CreditApplication[] | undefined>>) {
  useEffect(() => {
    const update = async (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (!id) return;
      try {
        const { data } = await api.get<CreditApplication>(`/api/credit-applications/${id}`);
        setRows((current) => {
          const rows = current ?? [];
          return rows.some((row) => row.id === data.id)
            ? rows.map((row) => row.id === data.id ? data : row)
            : [data, ...rows];
        });
      } catch { /* Los datos actuales siguen visibles si se pierde la conexión. */ }
    };
    window.addEventListener('credit-application-changed', update);
    return () => window.removeEventListener('credit-application-changed', update);
  }, [setRows]);
}

function useCanManage() {
  const roles = useAuthStore((s) => s.user?.roles ?? []);
  return useMemo(() => roles.includes('Administrador') || roles.includes('Supervisor'), [roles]);
}

function useCanManageCredit() {
  const roles = useAuthStore((s) => s.user?.roles ?? []);
  return useMemo(() => roles.includes('Administrador') || roles.includes('Supervisor') || roles.includes('Aprobador de créditos'), [roles]);
}

function apiError(err: unknown) {
  const axiosError = err as AxiosError<{ detail?: string; title?: string }>;
  if (axiosError.response?.status === 403) return 'No tienes permisos para realizar esta accion.';
  if (axiosError.response?.data?.detail) return axiosError.response.data.detail;
  if (axiosError.response?.data?.title) return axiosError.response.data.title;
  if (axiosError.message) return axiosError.message;
  return 'Ocurrio un error inesperado.';
}

function parseDelimitedCodes(value?: string) {
  if (!value?.trim()) return [];
  return Array.from(new Set(value
    .split(/[,\s;|]+/)
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean)));
}

function toInputDateTime(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function splitInputDateTime(value: string) {
  const [date, time = '09:00'] = value.split('T');
  return { date, time: time.slice(0, 5) };
}

function addDaysInputDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function commonActivityTimes(selected?: string) {
  const times = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];
  return selected && !times.includes(selected) ? [...times, selected].sort() : times;
}

function formatTimeLabel(value: string) {
  return new Date(`2000-01-01T${value}:00`).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
}

function formatLocalDateTime(value: string) {
  return new Date(value).toLocaleString('es-CO', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function toActivityPayload(payload: typeof emptyActivity | Activity) {
  return {
    ...payload,
    type: Number(payload.type),
    status: Number(payload.status),
    customerId: payload.customerId || null,
    dealId: payload.dealId || null,
    assignedUserId: payload.assignedUserId || null,
    scheduledAt: new Date(payload.scheduledAt).toISOString(),
    reminderAt: payload.reminderAt ? new Date(payload.reminderAt).toISOString() : null
  };
}

function QuoteTermField({ label, values, maximum, onChange }: { label: string; values: number[]; maximum: number; onChange: (values: number[]) => void }) {
  const [custom, setCustom] = useState('');
  const validCustom = Number.isInteger(Number(custom)) && Number(custom) >= 1 && Number(custom) <= maximum;
  const change = (term: number) => onChange(updateQuoteTerms(values, term, maximum));
  const addCustom = () => {
    if (!validCustom) return;
    onChange(updateQuoteTerms(values, Number(custom), maximum, false));
    setCustom('');
  };
  return <Box sx={{ gridColumn: '1 / -1', minWidth: 0 }}>
    <Typography fontWeight={800}>{label}</Typography>
    <Typography variant="caption" color="text.secondary">Marca uno o varios. Hasta {maximum} cuotas.</Typography>
    <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
      {[6, 12, 18, 24, 36, 40].filter(term => term <= maximum).map(term => <Button key={term} type="button" size="small"
        aria-pressed={values.includes(term)} variant={values.includes(term) ? 'contained' : 'outlined'} onClick={() => change(term)}>{term} cuotas</Button>)}
    </Stack>
    <Stack direction="row" gap={1} sx={{ mt: 1 }} alignItems="center">
      <TextField size="small" type="number" label="Otro plazo" value={custom} onChange={e => setCustom(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
        inputProps={{ min: 1, max: maximum, step: 1 }} sx={{ width: 130 }} />
      <Button type="button" onClick={addCustom} disabled={!validCustom}>Agregar plazo</Button>
    </Stack>
    <Stack direction="row" gap={.75} flexWrap="wrap" sx={{ mt: 1 }}>
      {values.map(term => <Chip key={term} label={`${term} cuotas`} color={term > maximum || term < 1 ? 'error' : 'primary'} variant="outlined"
        onDelete={() => change(term)} />)}
    </Stack>
    {(!values.length || values.some(term => term > maximum || term < 1)) && <Typography color="error" variant="caption">Selecciona al menos un plazo válido entre 1 y {maximum}.</Typography>}
  </Box>;
}

function CurrencyField({ label, value, onChange, size = 'small', fullWidth = true, sx, required = false, helperText }: { label: string; value?: number; onChange: (value: number) => void; size?: 'small' | 'medium'; fullWidth?: boolean; sx?: SxProps<Theme>; required?: boolean; helperText?: string }) {
  const displayValue = currencyInputValue(value);

  return <TextField
    fullWidth={fullWidth}
    size={size}
    sx={sx}
    label={label}
    required={required}
    helperText={helperText}
    value={displayValue}
    onChange={(event) => {
      const digits = event.target.value.replace(/\D/g, '');
      onChange(digits ? Number(digits) : 0);
    }}
    inputProps={{ inputMode: 'numeric' }}
  />;
}

function money(value?: number) { return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value ?? 0); }
function percent(value?: number) { return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(value ?? 0)}%`; }
function customerDisplayName(customer: Customer) {
  return [customer.firstNames, customer.lastNames].filter(Boolean).join(' ').trim() || customer.name || customer.email || 'Cliente';
}
function inventoryStatus(value: number) { return ['-', 'Disponible', 'Separada', 'Vendida', 'Usada', 'No disponible'][value] ?? 'Disponible'; }
function inventoryTone(value: number, expired?: boolean): 'success' | 'warning' | 'error' | 'default' {
  if (expired) return 'error';
  if (value === 1) return 'success';
  if (value === 2) return 'warning';
  if (value === 5) return 'error';
  return 'default';
}
function identificationDigits(value?: string) { return (value ?? '').replace(/\D/g, ''); }
async function openExternalLookup(url: string, identification?: string) {
  const digits = identificationDigits(identification);
  if (digits && navigator.clipboard?.writeText) await navigator.clipboard.writeText(digits).catch(() => undefined);
  window.open(url, '_blank', 'noopener,noreferrer');
}
function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}
function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('El archivo no parece ser una imagen valida.'));
    image.src = dataUrl;
  });
}
async function normalizeCompanyLogo(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('El logo debe estar en formato PNG, JPG o WebP.');
  }
  if (file.size > companyLogoMaxBytes) {
    throw new Error('El logo no puede superar 1 MB.');
  }

  const image = await loadImage(await readFileAsDataUrl(file));
  const canvas = document.createElement('canvas');
  canvas.width = companyLogoWidth;
  canvas.height = companyLogoHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo preparar el logo.');

  context.clearRect(0, 0, companyLogoWidth, companyLogoHeight);
  const scale = Math.min(companyLogoWidth / image.width, companyLogoHeight / image.height);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const x = Math.round((companyLogoWidth - width) / 2);
  const y = Math.round((companyLogoHeight - height) / 2);
  context.drawImage(image, x, y, width, height);
  return canvas.toDataURL('image/png');
}
async function normalizeDeliveryPhoto(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('La foto debe estar en formato PNG, JPG o WebP.');
  }
  if (file.size > deliveryPhotoMaxBytes) {
    throw new Error('La foto no puede superar 1 MB.');
  }

  const image = await loadImage(await readFileAsDataUrl(file));
  const canvas = document.createElement('canvas');
  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo preparar la foto.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
async function normalizeProductPhoto(file: File) {
  if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
    throw new Error('La foto debe estar en formato PNG, JPG o WebP.');
  }
  if (file.size > 5_000_000) {
    throw new Error('Cada foto debe pesar maximo 5 MB.');
  }

  const image = await loadImage(await readFileAsDataUrl(file));
  const canvas = document.createElement('canvas');
  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo preparar la foto.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('No se pudo preparar la foto para PDF.'));
        return;
      }
      const safeName = file.name.replace(/\.[^.]+$/, '') || 'producto';
      resolve(new File([blob], `${safeName}.jpg`, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.86);
  });
}
function IdentificationLookupAdornment({ identification, inline = false }: { identification?: string; inline?: boolean }) {
  const digits = identificationDigits(identification);
  const buttons = <Stack direction="row" spacing={.5}>
    <Button size="small" variant="outlined" disabled={!digits} onClick={() => void openExternalLookup(simitUrl, digits)}>Simit</Button>
    <Button size="small" variant="outlined" disabled={!digits} onClick={() => void openExternalLookup(runtUrl, digits)}>Runt</Button>
  </Stack>;
  return inline ? buttons : <InputAdornment position="end">{buttons}</InputAdornment>;
}
function timelineColor(tone: CustomerTimelineItem['tone']) {
  if (tone === 'success') return '#15803d';
  if (tone === 'warning') return '#b45309';
  if (tone === 'error') return '#b91c1c';
  if (tone === 'info') return uiPrimary;
  return '#64748b';
}
function timelineChipColor(tone: CustomerTimelineItem['tone']) {
  return tone === 'success' || tone === 'warning' || tone === 'error' ? tone : undefined;
}
function whatsappUrl(value: string, message?: string) {
  const digits = value.replace(/\D/g, '');
  const withCountry = digits.startsWith('57') ? digits : `57${digits}`;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${withCountry}${text}`;
}
function activityDueState(activity: Activity) {
  if (activity.status === 3 || activity.status === 4) return 'done';
  const scheduled = new Date(activity.scheduledAt);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  if (scheduled < start) return 'overdue';
  if (scheduled < end) return 'today';
  return 'upcoming';
}
function activityDueLabel(activity: Activity) {
  const state = activityDueState(activity);
  if (state === 'overdue') return 'Vencida';
  if (state === 'today') return 'Para hoy';
  if (state === 'done') return activity.status === 3 ? 'Completada' : 'Cancelada';
  return 'Proxima';
}
function activityTone(activity: Activity): 'success' | 'warning' | 'error' | 'default' {
  const state = activityDueState(activity);
  if (activity.status === 3) return 'success';
  if (activity.status === 4 || state === 'overdue') return 'error';
  if (state === 'today' || activity.status === 2) return 'warning';
  return 'default';
}
function alertSeverityTone(severity?: string): 'success' | 'warning' | 'error' | 'default' {
  if (severity === 'error') return 'error';
  if (severity === 'warning') return 'warning';
  if (severity === 'success') return 'success';
  return 'default';
}
function productName(product: Product) {
  return product.name?.trim() || [product.brand, product.model, product.line, product.version, product.reference].filter(Boolean).join(' ').trim() || 'Producto';
}
function productSelectorLabel(product: Product) {
  return [productName(product), product.reference, product.color].filter(Boolean).join(' - ');
}
function productSearchText(product: Product) {
  return normalizeSearch([
    productName(product),
    product.reference,
    product.category,
    product.brand,
    product.model,
    product.line,
    product.version,
    product.color,
    product.year?.toString()
  ].filter(Boolean).join(' '));
}
function normalizedQuoteChargeConcepts(concepts: QuoteChargeConcept[]) {
  const active = concepts.filter((concept) => concept.active).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  return active.length ? active : [
    { id: 'SEGURO', name: 'Seguro', code: 'SEGURO', calculationGroup: 'Seguro', defaultValueSource: 'SoatProducto', defaultAmount: 0, order: 1, active: true },
    { id: 'MATRICULA', name: 'Matricula', code: 'MATRICULA', calculationGroup: 'Gasto', defaultValueSource: 'MatriculaProducto', defaultAmount: 0, order: 2, active: true },
    { id: 'IMPUESTOS', name: 'Impuestos', code: 'IMPUESTOS', calculationGroup: 'Gasto', defaultValueSource: 'ImpuestosProducto', defaultAmount: 0, order: 3, active: true }
  ];
}
function quoteChargeDefaultValue(concept: QuoteChargeConcept, product?: Product) {
  if (concept.defaultValueSource === 'SoatProducto') return Number(product?.soat ?? 0);
  if (concept.defaultValueSource === 'MatriculaProducto') return Number(product?.registrationFee ?? 0);
  if (concept.defaultValueSource === 'ImpuestosProducto') return Number(product?.taxes ?? 0);
  if (concept.defaultValueSource === 'ValorFijo') return Number(concept.defaultAmount ?? 0);
  return 0;
}
function quoteChargeDefaults(product: Product | undefined, concepts: QuoteChargeConcept[]) {
  return concepts.reduce<Record<string, number>>((values, concept) => {
    values[concept.id] = quoteChargeDefaultValue(concept, product);
    return values;
  }, {});
}
function quoteChargeValues(item: typeof emptyQuoteItem, concepts: QuoteChargeConcept[], product?: Product) {
  return { ...quoteChargeDefaults(product, concepts), ...(item.chargeValues ?? {}) };
}
function quoteChargeTotals(item: typeof emptyQuoteItem, concepts: QuoteChargeConcept[], product?: Product) {
  const values = quoteChargeValues(item, concepts, product);
  return concepts.reduce((totals, concept) => {
    const value = Math.max(Number(values[concept.id]) || 0, 0);
    if (concept.calculationGroup === 'Seguro') {
      totals.insurance += value;
    } else {
      totals.administrativeFees += value;
    }
    return totals;
  }, { insurance: 0, administrativeFees: 0 });
}
function quoteChargeDefaultSourceLabel(source: string, fixedAmount: number) {
  if (source === 'SoatProducto') return 'SOAT del producto';
  if (source === 'MatriculaProducto') return 'Matricula del producto';
  if (source === 'ImpuestosProducto') return 'Impuestos del producto';
  if (source === 'ValorFijo') return `Valor fijo ${money(fixedAmount)}`;
  return 'Manual en cero';
}
function addDaysIso(dateIso: string, days: number) {
  const date = new Date(`${dateIso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}
function isApplianceCategoryName(category?: string) {
  return (category ?? '').toLowerCase().includes('electrodom');
}
function readableFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function moveReminderKeepingOffset(previousScheduledAt: string, previousReminderAt: string, nextScheduledAt: string) {
  const offset = new Date(previousScheduledAt).getTime() - new Date(previousReminderAt).getTime();
  return new Date(new Date(nextScheduledAt).getTime() - offset).toISOString();
}
function statusLabel(value: number) { return ['-', 'Activo', 'Inactivo', 'Suspendido'][value] ?? 'Activo'; }
function ratingLabel(value: number) { return ['-', 'Frio', 'Tibio', 'Caliente'][value] ?? 'Frio'; }
function typeLabel(value: number) { return ['-', 'Tarea', 'Llamada', 'Reunion'][value] ?? 'Tarea'; }
function activityStatus(value: number) { return ['-', 'Pendiente', 'En proceso', 'Completada', 'Cancelada'][value] ?? 'Pendiente'; }
function dealStatus(value: number) { return ['-', 'Abierto', 'Ganado', 'Perdido'][value] ?? 'Abierto'; }
function dealStatusForStage(stageName: string) {
  const normalized = stageName.trim().toLowerCase();
  if (normalized.includes('entregado')) return 2;
  if (normalized.includes('rechazado') || normalized.includes('desistido') || normalized.includes('perdido')) return 3;
  return 1;
}
function creditStatus(value: number) {
  return ({
    1: 'Cotizado',
    2: 'Documentos pendientes',
    3: 'Documentación lista',
    4: 'Credito en estudio',
    5: 'Aprobado',
    6: 'Rechazado',
    7: 'Entregado',
    8: 'Interesado',
    9: 'Desistido'
  } as Record<number, string>)[value] ?? 'Cotizado';
}
function creditTone(value: number): keyof typeof statusColors {
  if (value === 5 || value === 7) return 'success';
  if (value === 6 || value === 9) return 'error';
  if (value === 2) return 'warning';
  if (value === 3 || value === 4) return 'info';
  return 'default';
}
function documentStatus(value: number) { return ['-', 'Pendiente', 'Recibido', 'Validado', 'Rechazado'][value] ?? 'Pendiente'; }
function documentType(value: number) { return ['-', 'Cedula', 'Soporte ingresos', 'Recibo servicio', 'Referencias', 'Otro'][value] ?? 'Otro'; }
function deliveryStatus(value: number) { return ['-', 'Programada', 'Entregada', 'Cancelada'][value] ?? 'Programada'; }
function collectionOrderStatus(value: number) { return ['-', 'Emitida', 'Pagada', 'Parcial', 'Vencida', 'Anulada'][value] ?? 'Emitida'; }
function collectionOrderTone(value: number): 'success' | 'warning' | 'error' | 'default' {
  if (value === 2) return 'success';
  if (value === 3 || value === 1) return 'warning';
  if (value === 4 || value === 5) return 'error';
  return 'default';
}
function procedureType(value: number) { return ['-', 'SOAT', 'Matricula', 'Placas', 'Terceros'][value] ?? 'Tramite'; }
function procedureStatus(value: number) { return ['-', 'Pendiente', 'En proceso', 'Completado', 'Atrasado', 'Cancelado'][value] ?? 'Pendiente'; }
function procedureTone(value: number): 'success' | 'warning' | 'error' | 'default' {
  if (value === 3) return 'success';
  if (value === 4 || value === 5) return 'error';
  if (value === 1 || value === 2) return 'warning';
  return 'default';
}
const identificationOptions = [
  { value: 1, label: 'Cedula de ciudadania' },
  { value: 2, label: 'Cedula de extranjeria' },
  { value: 3, label: 'NIT' },
  { value: 4, label: 'Pasaporte' },
  { value: 5, label: 'Tarjeta de identidad' },
  { value: 6, label: 'Permiso por proteccion temporal' }
];
function identificationLabel(value: number) { return identificationOptions.find((x) => x.value === value)?.label ?? 'Identificacion'; }

function LoginRoute() {
  const token = useAuthStore((s) => s.accessToken);
  const logout = useAuthStore((s) => s.logout);
  const location = useLocation();
  const navigate = useNavigate();
  const signOut = (location.state as { signOut?: boolean } | null)?.signOut === true;
  useEffect(() => {
    if (!signOut) return;
    logout();
    navigate('/login', { replace: true, state: null });
  }, [signOut, logout, navigate]);
  if (signOut) return null;
  return token ? <Navigate to="/" replace /> : <LoginPage />;
}

export default function App() {
  const token = useAuthStore((s) => s.accessToken);
  return <ThemeProvider theme={theme}><CssBaseline /><Routes><Route path="/login" element={<LoginRoute />} /><Route path="/*" element={token ? <Layout /> : <Navigate to="/login" replace />} /></Routes></ThemeProvider>;
}
