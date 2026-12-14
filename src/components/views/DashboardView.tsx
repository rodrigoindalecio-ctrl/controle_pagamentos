import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import DoughnutChart from "../../DoughnutChart";
import GhostLinesChart from "../../GhostLinesChart";
import { Header, StatCard, parseDate, formatDisplayDate } from "../../App";
import { Bride, Payment, DashboardStats, AppSettings } from "../../types";
import { Calendar, TrendingUp, Wallet, Clock, Settings, Plus, CircleDollarSign, CheckCircle, XCircle, UserMinus, Award, Trophy, ChevronDown, X, Users, Heart, FileText, MapPin } from "lucide-react";

const DashboardView = ({ stats, payments, brides, onViewAll, filterYear, setFilterYear, filterMonth, setFilterMonth, settings, userProfile, isLoading }: { stats: DashboardStats | null, payments: Payment[], brides: Bride[], onViewAll: () => void, filterYear: string, setFilterYear: (y: string) => void, filterMonth: string, setFilterMonth: (m: string) => void, settings: AppSettings, key?: string, userProfile: any, isLoading?: boolean }) => {
  const currentYear = new Date().getFullYear();
  // --- Mapa de Ocupação de Agenda ---
  // --- Forecast de Faturamento Projetado ---
  const today = new Date();
  const forecastContratos = brides.filter(b => {
    if (!b.event_date) return false;
    const eventDate = parseDate(b.event_date);
    if (!eventDate) return false;
    // Deve ser no futuro e estar ativo/concluído
    today.setHours(0, 0, 0, 0); // Zera a hora de hoje para comparar apenas a data
    if (!(eventDate >= today && (b.status === 'Ativa' || b.status === 'Concluído'))) return false;

    // Deve respeitar o filtro de ano e mês
    const year = eventDate.getFullYear();
    const month = eventDate.getMonth() + 1;
    if (filterMonth === 'all') return String(year) === filterYear;
    return String(year) === filterYear && String(month) === filterMonth;
  });
  // O saldo a pagar de todos os contratos futuros do período filtrado
  const saldoAPagarEventosFuturos = forecastContratos.reduce((sum, b) => {
    const totalPaidForBride = payments
      .filter(p =>
        String(p.bride_id) === String(b.id) &&
        (p.status || '').trim().toLowerCase() === 'pago' &&
        Number(p.amount_paid) > 0 &&
        p.revenue_type !== 'bv'
      )
      .reduce((s, p) => s + (Number(p.amount_paid) || 0), 0);
    const contractValue = Number(b.contract_value) || 0;
    const realBalance = Math.max(0, contractValue - totalPaidForBride);
    return sum + realBalance;
  }, 0);

  // Faturamento Projetado = Tudo que já recebi no período + Saldo a pagar dos eventos desse período
  const forecastValor = (stats?.monthlyRevenue || 0) + saldoAPagarEventosFuturos;

  // Extrai dinamicamente todos os anos em que existem eventos (no mínimo 2024 a 2026)
  const availableYears = Array.from(new Set([
    2024, 2025, 2026,
    ...brides.filter(b => String(b.id) !== '58').map(b => {
      if (!b.event_date) return null;
      const d = String(b.event_date).split('T')[0];
      const y = parseInt(d.split('-')[0]) || parseInt(d.split('/')[2]);
      return y;
    }).filter(y => y !== null && !isNaN(y))
  ])).sort((a, b) => Number(a) - Number(b));
  const anosAgenda = ['2026', '2027', '2028'];
  const eventosPorAno = anosAgenda.map(ano =>
    brides.filter(b => b.event_date && b.event_date.startsWith(ano) && (b.status === 'Ativa' || b.status === 'Concluído')).length
  );

  const [showGrowthDetail, setShowGrowthDetail] = useState(false);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showContractsModal, setShowContractsModal] = useState(false);
  const [showCancellationsModal, setShowCancellationsModal] = useState(false);
  const [showAnnualBalanceModal, setShowAnnualBalanceModal] = useState(false);
  const [showLocationsModal, setShowLocationsModal] = useState(false);
  const [showBVInMix, setShowBVInMix] = useState(false);

  if (!stats) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        className="w-8 h-8 border-4 border-[#883545]/10 border-t-[#883545] rounded-full"
      />
      <p className="text-slate-400 font-medium italic animate-pulse">Carregando painel pela primeira vez...</p>
    </div>
  );

  const maxValRaw = Math.max(...(stats.chartData?.map(d => Math.max(d.revenue, d.expenses)) || [1]), 1);
  const maxVal = maxValRaw * 1.45; // 45% de margem no topo para caber os valores verticais

  const months = [
    { value: '1', label: 'Janeiro' },
    { value: '2', label: 'Fevereiro' },
    { value: '3', label: 'Março' },
    { value: '4', label: 'Abril' },
    { value: '5', label: 'Maio' },
    { value: '6', label: 'Junho' },
    { value: '7', label: 'Julho' },
    { value: '8', label: 'Agosto' },
    { value: '9', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' }
  ];

  const periodLabel = filterMonth === 'all' ? `Ano ${filterYear}` : `${months.find(m => m.value === filterMonth)?.label} ${filterYear}`;

  // --- Revenue Mix (Rosca) ---
  // --- Conversão de Novos Contratos ---
  const yearsToCompare = [Number(filterYear), Number(filterYear) + 1, Number(filterYear) + 2];
  const yearlyContracts = yearsToCompare.reduce((acc, year) => {
    acc[year] = brides.filter(b => b.created_at && parseDate(b.created_at)?.getFullYear() === year).length;
    return acc;
  }, {} as any);

  const yearlyCancellations = yearsToCompare.reduce((acc, year) => {
    acc[year] = brides.filter(b => (b.status || '').toLowerCase() === 'cancelado' && b.event_date && b.event_date.startsWith(String(year))).length;
    return acc;
  }, {} as any);

  const novosContratos = brides.filter(b => {
    if (!b.created_at) return false;
    const created = parseDate(b.created_at);
    if (!created) return false;
    const year = created.getFullYear();
    const month = created.getMonth() + 1;
    if (filterMonth === 'all') return String(year) === filterYear;
    return String(year) === filterYear && String(month) === filterMonth;
  }).length;
  // Agrupa contratos ativos/concluídos do período por tipo de serviço
  const contractsInPeriod = brides.filter(b => {
    if (!b.service_type) return false;
    if (b.status !== 'Ativa' && b.status !== 'Concluído') return false;
    const eventDate = b.event_date ? new Date(b.event_date) : null;
    if (!eventDate) return false;
    const year = eventDate.getFullYear();
    const month = eventDate.getMonth() + 1;
    if (filterMonth === 'all') return String(year) === filterYear;
    return String(year) === filterYear && String(month) === filterMonth;
  });
  // Mix de cores para o gráfico
  const mixColors = [
    '#883545', '#F59E42', '#4F46E5', '#10B981', '#F43F5E', '#FACC15', '#6366F1', '#A21CAF', '#0EA5E9', '#F472B6', '#22D3EE', '#A3E635'
  ];

  // --- Performance Reports: Serviço e Parceiro ---
  // 1. Serviço mais vendido (Baseado no volume de contratos ativos/concluídos no período)
  const serviceCounts = new Map();
  contractsInPeriod.forEach(b => {
    const type = b.service_type || 'Outro';
    serviceCounts.set(type, (serviceCounts.get(type) || 0) + 1);
  });
  let bestSellingService = 'N/A';
  let bestSellingCount = 0;
  serviceCounts.forEach((count, type) => {
    if (count > bestSellingCount) {
      bestSellingCount = count;
      bestSellingService = type;
    }
  });

  // 2. Balanço de Eventos do Ano (Realizados x A Realizar)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const yearEvents = brides.filter(b => {
    if (b.id === 58) return false; // Esconde a conta interna de BV
    const status = (b.status || '').trim().toLowerCase();
    if (status !== 'ativa' && status !== 'concluído' && status !== 'concluido') return false;
    const eventDate = b.event_date ? parseDate(b.event_date) : null;
    if (!eventDate) return false;
    return eventDate.getFullYear() === Number(filterYear);
  });

  const eventsDoneInYear = yearEvents.filter(b => {
    const status = (b.status || '').trim().toLowerCase();
    if (status === 'concluído' || status === 'concluido') return true;
    const eventDate = parseDate(b.event_date);
    if (!eventDate) return false;
    eventDate.setHours(0, 0, 0, 0);
    return eventDate < todayStart;
  }).length;

  const eventsTotalInYear = yearEvents.length;
  const eventsUpcomingInYear = eventsTotalInYear - eventsDoneInYear;
  const eventsDonePercent = eventsTotalInYear > 0 ? Math.round((eventsDoneInYear / eventsTotalInYear) * 100) : 0;

  // 3. Locais dos Eventos (todos os eventos válidos: ativos e concluídos)
  const validEventsAllYears = brides.filter(b => {
    if (b.id === 58) return false;
    const status = (b.status || '').trim().toLowerCase();
    return status === 'ativa' || status === 'concluído' || status === 'concluido';
  });

  const locationCountMap = new Map<string, { name: string; count: number }>();
  let eventsWithoutLocation = 0;
  validEventsAllYears.forEach(b => {
    const raw = (b.event_location || '').trim();
    const lower = raw.toLowerCase();
    if (!raw || raw === '-' || lower === 'não informado' || lower === 'nao informado') {
      eventsWithoutLocation += 1;
      return;
    }
    const existing = locationCountMap.get(lower);
    if (existing) {
      existing.count += 1;
    } else {
      locationCountMap.set(lower, { name: raw, count: 1 });
    }
  });

  const topLocations = Array.from(locationCountMap.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 3);

  const yearlyRevenueForFilter = payments.filter(p => {
    const d = p.payment_date ? parseDate(p.payment_date) : null;
    return d && d.getFullYear() === Number(filterYear) && (p.status || '').trim().toLowerCase() === 'pago';
  }).reduce((sum, p) => sum + (Number(p.amount_paid) || 0), 0);

  // --- Mix de Receita (Alinhado 100% com o Card de Receita Principal) ---
  const mixMap = new Map();
  const clientsWithRevenueInPeriod = new Set();

  // 1. Pegar todos os pagamentos realizados no período selecionado (Geralmente entradas > 0)
  const paymentsInPeriod = payments.filter(p => {
    const d = p.payment_date ? parseDate(p.payment_date) : null;
    if (!d || (p.status || '').trim().toLowerCase() !== 'pago') return false;

    // Helper simples para valor numérico
    const amount = typeof p.amount_paid === 'number' ? p.amount_paid : parseFloat(String(p.amount_paid).replace(/[R$\s]/g, '').replace(',', '.')) || 0;
    if (amount <= 0) return false; // Sincroniza com o card de Receita que só mostra entradas

    const year = d.getFullYear();
    const month = d.getMonth() + 1;

    const matchesYear = String(year) === filterYear;
    const matchesMonth = filterMonth === 'all' || String(month) === filterMonth;

    return matchesYear && matchesMonth;
  });

  // 2. Agrupar esses pagamentos por tipo de serviço do cliente
  paymentsInPeriod.forEach(p => {
    const amount = typeof p.amount_paid === 'number' ? p.amount_paid : parseFloat(String(p.amount_paid).replace(/[R$\s]/g, '').replace(',', '.')) || 0;

    // BV: detecta por revenue_type OU por bride_id === 58
    const isBV = p.revenue_type === 'bv' || String(p.bride_id) === '58';

    if (isBV) {
      if (showBVInMix) {
        clientsWithRevenueInPeriod.add('BV');
        const key = 'BV (Bonificação)';
        mixMap.set(key, (mixMap.get(key) || 0) + amount);
      }
    } else {
      const bride = brides.find(b => String(b.id) === String(p.bride_id));
      if (bride) {
        clientsWithRevenueInPeriod.add(bride.id);
        const rawKey = (bride.service_type || 'Não Definido').trim();
        const key = rawKey || 'Não Definido';
        mixMap.set(key, (mixMap.get(key) || 0) + amount);
      } else {
        // Pagamento de cliente sem registro atual (dados históricos)
        // Tenta usar o nome da noiva do próprio pagamento
        clientsWithRevenueInPeriod.add(p.bride_id);
        const key = 'Assessoria (Histórico)';
        mixMap.set(key, (mixMap.get(key) || 0) + amount);
      }
    }
  });

  const mixLabels = Array.from(mixMap.keys());
  const mixData = Array.from(mixMap.values());
  const totalMixValue = Array.from(mixMap.values()).reduce((a, b) => a + b, 0);

  // Ghost Lines: comparativo de receita por mês para o ano atual + 1 anterior
  const ghostYears = [String(currentYear - 1), String(currentYear)];
  const ghostMonths = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
  const ghostColors = ["#F59E42", "#883545"]; // Laranja, Vinho
  const ghostDatasets = ghostYears.map((year, idx) => {
    const data = ghostMonths.map((month, mIdx) => {
      const monthNum = mIdx + 1;
      const total = payments
        .filter(p => {
          const d = p.payment_date ? parseDate(p.payment_date) : null;
          return d && d.getFullYear() === Number(year) && d.getMonth() + 1 === monthNum && (p.status || '').trim().toLowerCase() === 'pago';
        })
        .reduce((sum, p) => sum + (Number(p.amount_paid) || 0), 0);
      return total > 0 ? total : null;
    });
    return {
      label: year,
      data,
      borderColor: ghostColors[idx],
      borderDash: year !== String(currentYear) ? [6, 4] : undefined,
      fill: false,
      pointRadius: 3,
      pointHoverRadius: 6,
    };
  });

  // Calculate balance LIVE from payments (more reliable than stored 'balance' field)
  const pendentesBase = brides
    .filter(b => b.status === 'Ativa' && b.event_date)
    .map(b => {
      // Sum all paid assessoria payments for this bride
      const totalPaidForBride = payments
        .filter(p =>
          String(p.bride_id) === String(b.id) &&
          (p.status || '').trim().toLowerCase() === 'pago' &&
          Number(p.amount_paid) > 0 &&
          p.revenue_type !== 'bv'
        )
        .reduce((sum, p) => sum + (Number(p.amount_paid) || 0), 0);
      const contractValue = Number(b.contract_value) || 0;
      const realBalance = Math.max(0, contractValue - totalPaidForBride);
      return {
        id: b.id,
        name: b.name,
        balance: realBalance,
        eventDate: parseDate(b.event_date) || new Date(),
      };
    })
    .filter(b => b.balance > 1)
    .sort((a, b) => a.eventDate.getTime() - b.eventDate.getTime());

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 lg:space-y-8 pb-10"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Header title={`Olá, ${userProfile.name.split(' ')[0]}! 👋`} subtitle={`Resumo Estratégica • ${periodLabel}`} />
          
          <button
            onClick={() => setShowPendingModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-100 rounded-full transition-colors ml-2 cursor-pointer shadow-sm active:scale-95"
          >
            <Clock className="w-4 h-4 text-rose-500" />
            <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest hidden sm:inline">Alertas</span>
            {pendentesBase.length > 0 && (
              <span className="bg-rose-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none">
                {pendentesBase.length}
              </span>
            )}
          </button>

          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 px-3 py-1 bg-amber-50 rounded-full border border-amber-100"
            >
              <div className="size-2 bg-amber-400 rounded-full animate-pulse" />
              <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest">Sincronizando</span>
            </motion.div>
          )}
        </div>

        {/* Period Filter Bar */}
        <div className="flex items-center gap-2 bg-white/70 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200/60 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.04)] hover:shadow-md transition-all duration-300">
          {/* Goal Indicator (Desktop) */}
          {filterMonth === 'all' && (
            <div className="hidden lg:flex items-center gap-3 px-4 py-1.5 bg-slate-50 rounded-xl mr-2">
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Meta {filterYear}</span>
                <span className="text-xs font-black text-[#883545]">R$ {settings.goals.annualRevenue.toLocaleString('pt-BR')}</span>
              </div>
              <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-1000"
                  style={{ width: `${Math.min(100, (yearlyRevenueForFilter / settings.goals.annualRevenue) * 100)}%` }}
                />
              </div>
              <span className="text-[10px] font-black text-emerald-600">
                {((yearlyRevenueForFilter / settings.goals.annualRevenue) * 100).toFixed(0)}%
              </span>
            </div>
          )}

          <div className="flex items-center gap-1 px-2 border-r border-slate-100">
            <Calendar className="size-4 text-[#883545]/40" />
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="bg-transparent text-xs font-black uppercase tracking-widest border-none focus:ring-0 cursor-pointer text-slate-700"
            >
              {availableYears.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1 px-2">
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="bg-transparent text-xs font-black uppercase tracking-widest border-none focus:ring-0 cursor-pointer text-slate-700"
            >
              <option value="all">Ano Inteiro</option>
              {months.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* All Stats Cards */}
      <div className="space-y-4 lg:space-y-6">
        {/* Row 1 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
            <StatCard
              label={`Eventos Ativos (${filterMonth === 'all' ? filterYear : months.find(m => m.value === filterMonth)?.label})`}
              value={stats.activeBrides.toString()}
              icon={Users}
              color="text-[#883545]"
            >
              {stats.activeBridesBreakdown && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold uppercase tracking-tighter">
                    <span className="text-slate-400">{stats.activeBridesBreakdown.label1 || '2026'}:</span>
                    <span className="text-[#883545] font-black">{stats.activeBridesBreakdown.year1 ?? stats.activeBridesBreakdown.year2026}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold uppercase tracking-tighter">
                    <span className="text-slate-400">{stats.activeBridesBreakdown.label2 || '2027'}:</span>
                    <span className="text-[#883545] font-black">{stats.activeBridesBreakdown.year2 ?? stats.activeBridesBreakdown.year2027}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold uppercase tracking-tighter">
                    <span className="text-slate-400">{stats.activeBridesBreakdown.label3 || '2028'}:</span>
                    <span className="text-[#883545] font-black">{stats.activeBridesBreakdown.year3 ?? stats.activeBridesBreakdown.year2028}</span>
                  </div>
                </div>
              )}
            </StatCard>
            <StatCard label={`Receita (${periodLabel})`} value={`R$ ${stats.monthlyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={TrendingUp} trend={`${stats.revenueTrend} vs anterior`} color="text-emerald-500" />
            <StatCard label={`Despesas (${periodLabel})`} value={`R$ ${stats.monthlyExpenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={Wallet} trend={`${stats.expensesTrend} vs anterior`} color="text-rose-500" />
            <div
              onClick={() => setShowContractsModal(true)}
              className="cursor-pointer group relative touch-none select-none transition-transform active:scale-95"
            >
              <StatCard
                label="Novos Contratos"
                value={novosContratos.toString()}
                icon={Plus}
                color="text-emerald-700"
              >
                <div className="flex gap-2.5 mt-1.5 pt-1.5 border-t border-slate-50">
                  {yearsToCompare.map(year => (
                    <div key={year} className="flex flex-col">
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-tighter">{year}</span>
                      <span className={`text-[11px] font-black ${String(year) === filterYear ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {yearlyContracts[year]}
                      </span>
                    </div>
                  ))}
                </div>
              </StatCard>
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
            <StatCard label="Ticket Médio" value={`R$ ${stats.ticketMedio.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} icon={CircleDollarSign} color="text-indigo-500" />
            <div
              onClick={() => setShowLocationsModal(true)}
              className="cursor-pointer group relative touch-none select-none transition-transform active:scale-95"
            >
              <StatCard
                label="Locais dos Eventos"
                value={validEventsAllYears.length.toString()}
                icon={MapPin}
                color="text-[#883545]"
              >
                <div className="space-y-1 mt-1.5 pt-1.5 border-t border-slate-50">
                  {topLocations.length === 0 ? (
                    <div className="text-[11px] font-bold text-slate-400 italic">Nenhum local informado</div>
                  ) : (
                    topLocations.map((loc) => (
                      <div key={loc.name} className="flex justify-between items-center gap-2 text-[11px] font-bold">
                        <span className="text-slate-600 truncate">{loc.name}</span>
                        <span className="text-[#883545] font-black shrink-0">{loc.count}</span>
                      </div>
                    ))
                  )}
                  {eventsWithoutLocation > 0 && (
                    <div className="flex justify-between items-center gap-2 text-[10px] font-bold text-slate-400 pt-0.5">
                      <span>Sem local informado</span>
                      <span>{eventsWithoutLocation}</span>
                    </div>
                  )}
                  <div className="text-[9px] font-black text-center text-[#883545]/50 uppercase tracking-widest pt-1 group-hover:text-[#883545] transition-colors">
                    Clique para ver todos
                  </div>
                </div>
              </StatCard>
            </div>
            <div
              onClick={(e) => {
                e.stopPropagation();
                setShowGrowthDetail(!showGrowthDetail);
              }}
              className="cursor-pointer group relative touch-none select-none transition-transform active:scale-95"
            >
              <StatCard
                label="Evolução Comercial"
                value={stats.growthYoY}
                icon={TrendingUp}
                color="text-blue-500"
              >
                <AnimatePresence>
                  {showGrowthDetail && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="space-y-1 overflow-hidden pt-1 border-t border-slate-50 mt-1"
                    >
                      {stats.growthYoYBreakdown ? (
                        <>
                          <div className="flex justify-between text-[11px] font-bold uppercase tracking-tighter">
                            <span className="text-slate-400">{filterYear}:</span>
                            <span className="text-blue-600 font-black">R$ {stats.growthYoYBreakdown.current.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between text-[11px] font-bold uppercase tracking-tighter">
                            <span className="text-slate-400">{Number(filterYear) - 1}:</span>
                            <span className="text-blue-600/60 font-black">R$ {stats.growthYoYBreakdown.previous.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        </>
                      ) : (
                        <div className="text-[9px] font-bold text-slate-400 italic text-center py-1">
                          Reinicie o servidor para carregar detalhes...
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                {!showGrowthDetail && (
                  <div className="text-[8px] font-black text-blue-400/50 uppercase tracking-widest text-center mt-1 group-hover:text-blue-500 transition-colors">
                    Clique para detalhes
                  </div>
                )}
              </StatCard>
            </div>
            <StatCard label="Serviço +Vendido" value={bestSellingService} icon={Award} color="text-amber-500" />
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
            <div
              onClick={() => setShowAnnualBalanceModal(true)}
              className="cursor-pointer group relative touch-none select-none transition-transform active:scale-95"
            >
              <StatCard
                label={`Balanço do Ano (${filterYear})`}
                value={eventsTotalInYear.toString()}
                icon={CheckCircle}
                color="text-[#883545]"
              >
                <div className="space-y-1.5 mt-2">
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${eventsDonePercent}%` }}
                    />
                  </div>
                  <div className="space-y-1 pt-1 border-t border-slate-50">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-400">REALIZADOS:</span>
                      <span className="text-emerald-600">{eventsDoneInYear}</span>
                    </div>
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-400">A REALIZAR:</span>
                      <span className="text-[#883545]">{eventsUpcomingInYear}</span>
                    </div>
                  </div>
                  <div className="text-[9px] font-black text-center text-[#883545]/50 uppercase tracking-widest pt-1 group-hover:text-[#883545] transition-colors">
                    Clique para detalhes
                  </div>
                </div>
              </StatCard>
            </div>
            <StatCard label="Média Mensal" value={`R$ ${((stats.chartData && stats.chartData.length > 0) ? (stats.chartData.reduce((sum, d) => sum + d.revenue, 0) / stats.chartData.length) : 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} icon={Calendar} color="text-slate-600" />
            <div
              onClick={() => setShowCancellationsModal(true)}
              className="cursor-pointer group relative touch-none select-none transition-transform active:scale-95"
            >
              <StatCard
                label="Cancelamentos"
                value={stats.cancellations.count.toString()}
                icon={UserMinus}
                color="text-rose-600"
              >
                <div className="flex gap-2.5 mb-2">
                  {yearsToCompare.map(year => (
                    <div key={year} className="flex flex-col">
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-tighter">{year}</span>
                      <span className={`text-[11px] font-black ${String(year) === filterYear ? 'text-rose-600' : 'text-slate-400'}`}>
                        {yearlyCancellations[year]}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 pt-1.5 border-t border-slate-50">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-400">FINA:</span>
                    <span className="text-emerald-600">R$ {stats.cancellations.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-400">PERDA:</span>
                    <span className="text-rose-500">R$ {stats.cancellations.lost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </StatCard>
            </div>
            <StatCard label="Faturamento Projetado" value={`R$ ${forecastValor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} icon={TrendingUp} color="text-blue-700" />
          </div>
      </div>

      {/* Mix de Receita por Serviço — Card expandido */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#883545]/10 overflow-hidden">
        <div className="p-5 lg:p-8 border-b border-[#883545]/5 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-800 uppercase tracking-widest">Mix de Receita por Serviço</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Distribuição baseada em recebimentos de caixa no período</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowBVInMix(!showBVInMix)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all ${showBVInMix ? 'bg-[#883545] text-white border-[#883545]' : 'bg-white text-slate-400 border-slate-200 hover:border-[#883545]/30'}`}
            >
              <div className={`w-2 h-2 rounded-full ${showBVInMix ? 'bg-white animate-pulse' : 'bg-slate-300'}`} />
              <span className="text-[9px] font-black uppercase tracking-widest">Incluir BV</span>
            </button>
            <span className="text-[10px] font-black text-[#883545] bg-[#883545]/5 px-3 py-1.5 rounded-full uppercase tracking-widest">
              {clientsWithRevenueInPeriod.size} Clientes Recebidos
            </span>
          </div>
        </div>

        {mixLabels.length > 0 ? (
          <div className="flex flex-col lg:flex-row">
            {/* Rosca à esquerda */}
            <div className="flex items-center justify-center p-6 lg:p-10 lg:w-2/5 border-b lg:border-b-0 lg:border-r border-[#883545]/5">
              <DoughnutChart
                labels={mixLabels}
                data={mixData}
                colors={mixLabels.map((_, i) => mixColors[i % mixColors.length])}
                title="Receita por Tipo de Serviço"
              />
            </div>

            {/* Lista ranqueada à direita */}
            <div className="flex-1 p-6 lg:p-8 space-y-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-5">Ranking por Receita Gerada</p>
              {(() => {
                const total = mixData.reduce((s, v) => s + v, 0);
                const sorted = mixLabels
                  .map((label, i) => ({ label, value: mixData[i], color: mixColors[i % mixColors.length] }))
                  .sort((a, b) => b.value - a.value);
                return sorted.map((item, i) => {
                  const pct = total > 0 ? (item.value / total) * 100 : 0;
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex items-center justify-center w-5 h-5 rounded-full text-white text-[9px] font-black shrink-0"
                            style={{ backgroundColor: item.color }}
                          >
                            {i + 1}
                          </div>
                          <span className="text-xs font-bold text-slate-700 truncate max-w-[160px]">{item.label}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[10px] font-black text-slate-400">{pct.toFixed(1)}%</span>
                          <span className="text-sm font-black text-slate-800">
                            R$ {item.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.8, delay: i * 0.1, ease: 'easeOut' }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
              <div className="pt-4 mt-2 border-t border-slate-100 flex justify-between items-center">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total</span>
                <span className="text-base font-black text-[#883545]">
                  R$ {mixData.reduce((s, v) => s + v, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-20 text-slate-400 text-sm italic font-medium">
            Sem contratos no período selecionado.
          </div>
        )}
      </div>

      {/* Fluxo de Caixa */}
      <div className="bg-white p-4 lg:p-8 rounded-xl shadow-sm border border-[#883545]/10 flex flex-col">
        <div className="flex justify-between items-center mb-6 lg:mb-8">
          <div>
            <h3 className="text-lg lg:text-xl font-bold">Fluxo de Caixa</h3>
            <p className="text-slate-500 text-xs lg:text-sm">Comparativo mensal: Receitas vs Despesas</p>
          </div>
        </div>
        <div className="flex-1 min-h-[250px] flex items-end justify-around gap-1 lg:gap-4 px-2 lg:px-4">
          {(stats.chartData || []).map((data, i) => (
            <div key={i} className="flex flex-col items-center gap-2 h-full justify-end">
              <div className="flex justify-center gap-1 lg:gap-2 items-end h-[180px] lg:h-[220px] mb-12 lg:mb-16 relative">
                {/* Revenue Bar */}
                <div className="relative flex flex-col items-center justify-end h-full w-3 lg:w-6 group/rev">
                  {data.revenue > 0 && (
                    <div
                      className="absolute whitespace-nowrap text-[8px] lg:text-[10px] font-black text-[#883545] transition-all duration-1000"
                      style={{
                        bottom: `${(data.revenue / maxVal) * 100}%`,
                        paddingBottom: '6px',
                        transform: 'rotate(-90deg)',
                        transformOrigin: 'left bottom',
                        left: '50%'
                      }}
                    >
                      R$ {data.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  )}
                  <div
                    className="w-full bg-[#883545] rounded-t-mg lg:rounded-t-lg transition-all duration-1000 shadow-sm"
                    style={{ height: `${Math.max((data.revenue / maxVal) * 100, 4)}%` }}
                  />
                </div>
                {/* Expenses Bar */}
                <div className="relative flex flex-col items-center justify-end h-full w-3 lg:w-6 group/exp">
                  {data.expenses > 0 && (
                    <div
                      className="absolute whitespace-nowrap text-[8px] lg:text-[10px] font-black text-slate-400 transition-all duration-1000"
                      style={{
                        bottom: `${(data.expenses / maxVal) * 100}%`,
                        paddingBottom: '6px',
                        transform: 'rotate(-90deg)',
                        transformOrigin: 'left bottom',
                        left: '50%'
                      }}
                    >
                      R$ {data.expenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  )}
                  <div
                    className="w-full bg-slate-200 rounded-t-mg lg:rounded-t-lg transition-all duration-1000 shadow-sm"
                    style={{ height: `${Math.max((data.expenses / maxVal) * 100, 2)}%` }}
                  />
                </div>
              </div>
              <span className="text-[10px] lg:text-xs font-bold text-slate-400 mt-1">{data.month}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Ghost Lines Chart: Comparativo de anos */}
      <div className="bg-white p-4 lg:p-8 rounded-xl shadow-sm border border-[#883545]/10 flex flex-col">
        <h3 className="text-lg lg:text-xl font-bold mb-4">Comparativo de Receita por Ano</h3>
        <GhostLinesChart
          labels={ghostMonths}
          datasets={ghostDatasets}
          title="Receita Mensal por Ano"
        />
      </div>

      <ContractsModal
        isOpen={showContractsModal}
        onClose={() => setShowContractsModal(false)}
        brides={brides}
        months={months}
      />
      <CancellationsModal
        isOpen={showCancellationsModal}
        onClose={() => setShowCancellationsModal(false)}
        brides={brides}
        filterYear={filterYear}
      />
      <AnnualBalanceModal
        isOpen={showAnnualBalanceModal}
        onClose={() => setShowAnnualBalanceModal(false)}
        events={yearEvents}
        filterYear={filterYear}
        todayStart={todayStart}
      />
      <LocationsModal
        isOpen={showLocationsModal}
        onClose={() => setShowLocationsModal(false)}
        events={validEventsAllYears}
        filterYear={filterYear}
      />
      <PendingModal
        isOpen={showPendingModal}
        onClose={() => setShowPendingModal(false)}
        pendentes={pendentesBase.slice(0, 10)}
      />
    </motion.div >
  );
};

// --- Pending Modal ---
const PendingModal = ({ isOpen, onClose, pendentes }: { isOpen: boolean, onClose: () => void, pendentes: any[] }) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4 lg:p-8"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white w-full max-w-lg max-h-[90vh] rounded-[2rem] shadow-xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          <div className="p-5 lg:p-8 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 shadow-sm">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-800 tracking-tight">Alertas de Pendência</h3>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-1">
                  10 Próximos Recebimentos
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 lg:p-8">
            {pendentes.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-slate-400 py-12 text-center">
                <CircleDollarSign className="w-12 h-12 opacity-20 mb-3" />
                <p className="text-sm italic font-bold">Nenhum recebimento pendente no radar.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {pendentes.map((b) => {
                  const today = new Date();
                  const daysLeft = Math.ceil((b.eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                  const vencendo = daysLeft <= 10 && daysLeft >= 0;
                  const atrasado = daysLeft < 0;
                  return (
                    <div key={b.id} className="flex items-center gap-4 p-4 rounded-2xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-all group">
                      <div className={`w-14 h-14 flex flex-col items-center justify-center rounded-xl shadow-sm shrink-0 leading-none ${atrasado ? 'bg-slate-700 text-white' : vencendo ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-600'}`}>
                        <span className="text-xl font-black">{atrasado ? '!' : Math.max(daysLeft, 0)}</span>
                        <span className="text-[8px] font-black uppercase tracking-widest opacity-80 mt-1">{atrasado ? 'ATRASO' : 'DIAS'}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black truncate text-slate-800 mb-1.5 uppercase tracking-tighter">{b.name}</p>
                        <div className="flex flex-col gap-0.5">
                          <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">A RECEBER:</p>
                          <p className="text-base font-black text-[#883545]">R$ {b.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                        </div>
                      </div>
                      {(vencendo || atrasado) && <span className="w-3 h-3 rounded-full bg-rose-500 animate-pulse shrink-0 shadow-sm"></span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

// --- Cancellations Modal ---
const CancellationsModal = ({ isOpen, onClose, brides, filterYear }: { isOpen: boolean, onClose: () => void, brides: Bride[], filterYear: string }) => {
  const canceledBrides = brides.filter(b => (b.status || '').toLowerCase() === 'cancelado' && b.event_date && b.event_date.startsWith(filterYear));

  const totalFina = canceledBrides.reduce((sum, b) => sum + (Number(b.contract_value) || 0), 0);
  const totalOriginal = canceledBrides.reduce((sum, b) => sum + (Number(b.original_value) || 0), 0);
  const totalPerda = totalOriginal - totalFina;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 lg:p-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-rose-100 flex flex-col"
          >
            <div className="bg-rose-50 p-3 lg:p-4 border-b border-rose-100 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <div className="size-8 bg-rose-600 text-white rounded-lg flex items-center justify-center">
                  <UserMinus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm lg:text-lg font-bold text-slate-800 leading-tight">Detahes de Cancelamentos</h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Eventos em {filterYear}</p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full transition-colors"><X className="w-4 h-4 text-slate-400" /></button>
            </div>

            <div className="flex-1 overflow-auto p-3 lg:p-4">
              {canceledBrides.length > 0 ? (
                <table className="w-full text-left border-separate border-spacing-0">
                  <thead>
                    <tr>
                      <th className="py-2 px-3 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Cliente</th>
                      <th className="py-2 px-3 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Data Evento</th>
                      <th className="py-2 px-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center border-b border-slate-100">Original</th>
                      <th className="py-2 px-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center border-b border-slate-100">Multa (FINA)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {canceledBrides.map((b, i) => (
                      <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-1 px-3 text-[10px] font-bold text-slate-800 uppercase tracking-tighter">{b.name}</td>
                        <td className="py-1 px-3 text-[10px] font-bold text-slate-500">{b.event_date ? new Date(b.event_date + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="py-1 px-3 text-[10px] font-black text-center text-slate-400">R$ {Number(b.original_value).toLocaleString('pt-BR')}</td>
                        <td className="py-1 px-3 text-[10px] font-black text-center text-emerald-600">R$ {Number(b.contract_value).toLocaleString('pt-BR')}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="z-20 bg-white sticky bottom-0">
                    <tr className="bg-slate-50 border-t-2 border-slate-100 text-xs font-black">
                      <td colSpan={2} className="py-2 px-3 text-slate-400 uppercase">Totais Anuais</td>
                      <td className="py-2 px-3 text-center text-slate-500 font-black">R$ {totalOriginal.toLocaleString('pt-BR')}</td>
                      <td className="py-2 px-3 text-center text-emerald-600 font-black">R$ {totalFina.toLocaleString('pt-BR')}</td>
                    </tr>
                    <tr className="bg-rose-600 text-white">
                      <td colSpan={3} className="py-2 px-3 text-[10px] font-black uppercase">Receita Perdida Total (PERDA)</td>
                      <td className="py-2 px-3 text-center text-sm font-black">R$ {totalPerda.toLocaleString('pt-BR')}</td>
                    </tr>
                  </tfoot>
                </table>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400 italic text-sm">
                  Nenhum cancelamento encontrado para o ano de {filterYear}.
                </div>
              )}
            </div>

            <div className="p-2 bg-slate-50 text-center shrink-0 border-t border-slate-100">
              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest italic tracking-[0.1em]">Análise baseada em eventos com status "Cancelado" e multa registrada</p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const MonthlyContractsModal = ({ isOpen, onClose, year, month, monthLabel, brides }: { isOpen: boolean, onClose: () => void, year: number, month: number, monthLabel: string, brides: Bride[] }) => {
  if (!isOpen) return null;

  const filteredBrides = brides.filter(b => {
    const createdDate = parseDate(b.created_at);
    if (!createdDate || createdDate.getFullYear() !== year) return false;
    if (month > 0 && createdDate.getMonth() + 1 !== month) return false;
    return true;
  });

  const title = month > 0 ? `Contratos: ${monthLabel} / ${year}` : `Contratos: Todos de ${year}`;
  const totalLabel = month > 0 ? "Valor Total no Mês" : "Valor Total no Ano";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4 lg:p-8"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white w-full max-w-2xl max-h-[85vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-slate-100"
          onClick={e => e.stopPropagation()}
        >
          <div className="p-6 lg:p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[#883545] text-white rounded-2xl flex items-center justify-center shadow-lg shadow-[#883545]/20">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-800 tracking-tight">{title}</h3>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                  {filteredBrides.length} {filteredBrides.length === 1 ? 'Contrato Fechado' : 'Contratos Fechados'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-colors text-slate-400 hover:text-[#883545]">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-auto p-4 lg:p-6">
            {filteredBrides.length === 0 ? (
              <div className="py-20 text-center text-slate-400 italic font-bold">Nenhum contrato encontrado.</div>
            ) : (
              <table className="w-full text-left border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className="pb-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">Cliente</th>
                    <th className="pb-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">Tipo de Serviço</th>
                    <th className="pb-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">Fechamento</th>
                    <th className="pb-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right border-b border-slate-50">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredBrides.map((b, i) => (
                    <tr key={i} className="group hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-4 text-sm font-bold text-slate-800 group-hover:text-[#883545] transition-colors uppercase tracking-tighter">{b.name}</td>
                      <td className="py-4 px-4">
                        <span className="px-2 py-1 bg-slate-100 rounded-lg text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                          {b.service_type || 'Não definido'}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs font-bold text-slate-500">{formatDisplayDate(b.created_at)}</td>
                      <td className="py-4 px-4 text-sm font-black text-slate-900 text-right">
                        R$ {Number(b.contract_value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          
          <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{totalLabel}</span>
            <span className="text-xl font-black text-[#883545]">
              R$ {filteredBrides.reduce((acc, b) => acc + (Number(b.contract_value) || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

const ContractsModal = ({ isOpen, onClose, brides, months }: { isOpen: boolean, onClose: () => void, brides: Bride[], months: any[] }) => {
  const [selectedDetail, setSelectedDetail] = useState<{ month: number, year: number, label: string } | null>(null);
  const years = [2024, 2025, 2026];
  const tableData = months.map(m => {
    const monthIndex = Number(m.value);
    const row: any = { label: m.label, monthIndex, values: {} };
    years.forEach(year => {
      row.values[year] = brides.filter(b => {
        const createdDate = parseDate(b.created_at);
        return createdDate && createdDate.getFullYear() === year && createdDate.getMonth() + 1 === monthIndex;
      }).length;
    });
    return row;
  });
  const totals = years.reduce((acc: any, year) => {
    acc[year] = tableData.reduce((sum, row) => sum + (row.values[year] || 0), 0);
    return acc;
  }, {});
  const averages = years.reduce((acc: any, year) => {
    acc[year] = (totals[year] / 12).toFixed(1);
    return acc;
  }, {});

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 lg:p-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[#883545]/10 flex flex-col"
          >
            <div className="bg-[#883545]/5 p-3 lg:p-4 border-b border-[#883545]/10 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <div className="size-8 bg-[#883545] text-white rounded-lg flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm lg:text-lg font-bold text-slate-800 leading-tight">Contagem de Novos Contratos</h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Comparativo Anual x Mensal</p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full transition-colors"><X className="w-4 h-4 text-slate-400" /></button>
            </div>

            <div className="flex-1 overflow-hidden p-3 lg:p-4">
              <table className="w-full text-left border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className="py-2 px-3 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Mês</th>
                    {years.map(year => (
                      <th key={year} className="py-2 px-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center border-b border-slate-100">{year}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {tableData.map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-1 px-3 text-[10px] font-bold text-slate-600 uppercase tracking-tighter">{row.label}</td>
                      {years.map(year => (
                        <td 
                          key={year} 
                          onClick={() => row.values[year] > 0 && setSelectedDetail({ month: row.monthIndex, year, label: row.label })}
                          className={`py-1 px-3 text-xs font-black text-center ${row.values[year] > 0 ? 'text-[#883545] cursor-pointer hover:scale-125 transition-transform' : 'text-slate-300'}`}
                        >
                          {row.values[year] || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="z-20 bg-white">
                  <tr className="bg-slate-50/80 border-t-2 border-slate-100">
                    <td className="py-2 px-3 text-[10px] font-black text-[#883545] uppercase">Total Geral</td>
                    {years.map(year => (
                      <td 
                        key={year} 
                        onClick={() => totals[year] > 0 && setSelectedDetail({ month: 0, year, label: 'Ano' })}
                        className="py-2 px-3 text-sm font-black text-[#883545] text-center cursor-pointer hover:scale-110 transition-transform"
                      >
                        {totals[year]}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-[#883545] text-white">
                    <td className="py-2 px-3 text-[10px] font-black uppercase">Média Mensal</td>
                    {years.map(year => (
                      <td key={year} className="py-2 px-3 text-sm font-black text-center">{averages[year].replace('.', ',')}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="p-2 bg-slate-50 text-center shrink-0 border-t border-slate-100">
              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest italic tracking-[0.1em]">Valores baseados na data de criação do registro no sistema</p>
            </div>

            <MonthlyContractsModal
              isOpen={!!selectedDetail}
              onClose={() => setSelectedDetail(null)}
              year={selectedDetail?.year || 0}
              month={selectedDetail?.month || 0}
              monthLabel={selectedDetail?.label || ''}
              brides={brides}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const AnnualBalanceModal = ({ isOpen, onClose, events, filterYear, todayStart }: { isOpen: boolean, onClose: () => void, events: Bride[], filterYear: string, todayStart: Date }) => {
  const [filterTab, setFilterTab] = useState<'all' | 'done' | 'upcoming'>('all');

  const isEventDone = (b: Bride) => {
    const status = (b.status || '').trim().toLowerCase();
    if (status === 'concluído' || status === 'concluido') return true;
    const eventDate = parseDate(b.event_date);
    if (!eventDate) return false;
    eventDate.setHours(0, 0, 0, 0);
    return eventDate < todayStart;
  };

  const sortedEvents = [...events].sort((a, b) => {
    const tA = a.event_date ? (parseDate(a.event_date)?.getTime() || 0) : 0;
    const tB = b.event_date ? (parseDate(b.event_date)?.getTime() || 0) : 0;
    return tA - tB;
  });

  const doneCount = sortedEvents.filter(isEventDone).length;
  const upcomingCount = sortedEvents.length - doneCount;

  const visibleEvents = sortedEvents.filter(b => {
    if (filterTab === 'done') return isEventDone(b);
    if (filterTab === 'upcoming') return !isEventDone(b);
    return true;
  });

  const totalBilled = visibleEvents.reduce((sum, b) => sum + (Number(b.contract_value) || 0), 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 lg:p-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[#883545]/10 flex flex-col"
          >
            <div className="bg-[#883545]/5 p-4 border-b border-[#883545]/10 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-9 bg-[#883545] text-white rounded-xl flex items-center justify-center">
                  <CheckCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm lg:text-lg font-bold text-slate-800 leading-tight">
                    Balanço do Ano ({filterYear})
                  </h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {doneCount} realizados • {upcomingCount} a realizar • {sortedEvents.length} total
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full transition-colors">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex gap-2 shrink-0">
              <button
                onClick={() => setFilterTab('all')}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${filterTab === 'all' ? 'bg-[#883545] text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
              >
                Todos ({sortedEvents.length})
              </button>
              <button
                onClick={() => setFilterTab('done')}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${filterTab === 'done' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
              >
                Realizados ({doneCount})
              </button>
              <button
                onClick={() => setFilterTab('upcoming')}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${filterTab === 'upcoming' ? 'bg-[#883545]/80 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
              >
                A Realizar ({upcomingCount})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 lg:p-4">
              {visibleEvents.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs font-bold italic">
                  Nenhum evento encontrado neste filtro.
                </div>
              ) : (
                <table className="w-full text-left border-separate border-spacing-0">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr>
                      <th className="py-2 px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Nome</th>
                      <th className="py-2 px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 whitespace-nowrap">Data</th>
                      <th className="py-2 px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Tipo de Contrato</th>
                      <th className="py-2 px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 text-right whitespace-nowrap">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {visibleEvents.map((bride) => {
                      const done = isEventDone(bride);
                      return (
                        <tr key={bride.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${done ? 'bg-emerald-500' : 'bg-[#883545]'}`} title={done ? 'Realizado' : 'A realizar'} />
                              <span className="text-xs font-bold text-slate-800">{bride.name}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                            {bride.event_date ? formatDisplayDate(bride.event_date) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-medium text-slate-600">
                            {bride.service_type || 'Não definido'}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-black text-slate-800 text-right whitespace-nowrap">
                            R$ {(Number(bride.contract_value) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-[#883545] text-white px-5 py-3.5 flex justify-between items-center shrink-0">
              <span className="text-xs font-black uppercase tracking-widest">
                Valor Total Faturado ({visibleEvents.length} {visibleEvents.length === 1 ? 'evento' : 'eventos'})
              </span>
              <span className="text-base lg:text-lg font-black whitespace-nowrap">
                R$ {totalBilled.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const LocationsModal = ({ isOpen, onClose, events, filterYear }: { isOpen: boolean, onClose: () => void, events: Bride[], filterYear: string }) => {
  const [scope, setScope] = useState<'all' | 'year'>('all');

  const scopedEvents = scope === 'year'
    ? events.filter(b => {
        const d = b.event_date ? parseDate(b.event_date) : null;
        return d && String(d.getFullYear()) === filterYear;
      })
    : events;

  const map = new Map<string, { name: string; count: number }>();
  let withoutLocation = 0;

  scopedEvents.forEach(b => {
    const raw = (b.event_location || '').trim();
    const lower = raw.toLowerCase();
    if (!raw || raw === '-' || lower === 'não informado' || lower === 'nao informado') {
      withoutLocation += 1;
      return;
    }
    const existing = map.get(lower);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(lower, { name: raw, count: 1 });
    }
  });

  const rankedLocations = Array.from(map.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));

  const totalWithLocation = scopedEvents.length - withoutLocation;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 lg:p-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[#883545]/10 flex flex-col"
          >
            <div className="bg-[#883545]/5 p-4 border-b border-[#883545]/10 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-9 bg-[#883545] text-white rounded-xl flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm lg:text-lg font-bold text-slate-800 leading-tight">
                    Locais dos Eventos
                  </h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {totalWithLocation} com local definido • {withoutLocation} sem local • {scopedEvents.length} totais
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full transition-colors">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex gap-2 shrink-0">
              <button
                onClick={() => setScope('all')}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${scope === 'all' ? 'bg-[#883545] text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
              >
                Todos os Anos ({events.length})
              </button>
              <button
                onClick={() => setScope('year')}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${scope === 'year' ? 'bg-[#883545] text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
              >
                Apenas {filterYear}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 lg:p-4">
              {rankedLocations.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs font-bold italic">
                  Nenhum evento com local informado neste período.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rankedLocations.map((loc, idx) => {
                    const pct = totalWithLocation > 0 ? Math.round((loc.count / totalWithLocation) * 100) : 0;
                    return (
                      <div key={loc.name} className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 space-y-1.5">
                        <div className="flex justify-between items-center gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="size-6 rounded-lg bg-[#883545]/10 text-[#883545] text-[10px] font-black flex items-center justify-center shrink-0">
                              {idx + 1}º
                            </span>
                            <span className="text-xs font-bold text-slate-800 truncate">{loc.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-bold text-slate-400">{pct}%</span>
                            <span className="text-xs font-black text-[#883545] bg-[#883545]/10 px-2.5 py-0.5 rounded-full">
                              {loc.count} {loc.count === 1 ? 'evento' : 'eventos'}
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#883545] rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {withoutLocation > 0 && (
                <div className="mt-4 p-3 rounded-xl bg-amber-50/70 border border-amber-200/60 flex justify-between items-center">
                  <span className="text-xs font-bold text-amber-800">
                    Eventos antigos / sem local cadastrado
                  </span>
                  <span className="text-xs font-black text-amber-800">
                    {withoutLocation} {withoutLocation === 1 ? 'evento' : 'eventos'}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-[#883545] text-white px-5 py-3.5 flex justify-between items-center shrink-0">
              <span className="text-xs font-black uppercase tracking-widest">
                Total de Eventos ({rankedLocations.length} {rankedLocations.length === 1 ? 'local' : 'locais'})
              </span>
              <span className="text-base lg:text-lg font-black">
                {scopedEvents.length}
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export { DashboardView };
