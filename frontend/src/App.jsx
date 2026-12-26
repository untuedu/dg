import React, {useEffect, useMemo, useState} from 'react';
import {Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {
    Activity,
    ArrowDownUp,
    ArrowRight,
    Bell,
    Check,
    ChevronDown,
    Clock3,
    Gavel,
    Grid2X2,
    Heart,
    HelpCircle,
    LayoutDashboard,
    ListFilter,
    LogOut,
    Menu,
    Plus,
    Search,
    ShieldCheck,
    Sparkles,
    TrendingUp,
    Trophy,
    UserRound,
    Wallet,
    X
} from 'lucide-react';

const fmt = n => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
const timeLeft = s => s <= 0 ? 'Đã kết thúc' : `${Math.floor(s / 3600).toString().padStart(2, '0')}:${Math.floor(s % 3600 / 60).toString().padStart(2, '0')}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
const API = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8080`;
const fromApi = a => ({
    id: a.id,
    name: a.name,
    category: a.category,
    maker: a.maker,
    price: Number(a.currentPrice),
    start: Number(a.startingPrice),
    increment: Number(a.bidIncrement),
    bids: Number(a.bidCount || 0),
    ends: a.status === 'LIVE' ? Math.max(0, Math.floor((Date.parse(a.endsAt) - Date.now()) / 1000)) : a.status === 'SCHEDULED' ? Math.max(0, Math.floor((Date.parse(a.startsAt) - Date.now()) / 1000)) : 0,
    status: a.status === 'LIVE' ? 'live' : a.status === 'SCHEDULED' ? 'scheduled' : 'ended',
    winner: a.winner?.name || null,
    image: a.imageUrl || '',
    seller: a.sellerName,
    ownerId: a.sellerId,
    location: a.location,
    description: a.description || ''
});

function App() {
    const [auctions, setAuctions] = useState([]);
    const [page, setPage] = useState('Tổng quan');
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('Tất cả');
    const [toast, setToast] = useState('');
    const [modal, setModal] = useState('');
    const [authMode, setAuthMode] = useState('login');
    const [bidValue, setBidValue] = useState('');
    const [mine, setMine] = useState([]);
    const [mobileNav, setMobileNav] = useState(false);
    const [sort, setSort] = useState('ending');
    const [user, setUser] = useState(null);
    const [ticks, setTicks] = useState(0);
    const [realTime, setRealTime] = useState(true);
    const [apiMode, setApiMode] = useState(false);
    const [apiStatus, setApiStatus] = useState('loading');
    const [apiError, setApiError] = useState('');
    const [apiToken, setApiToken] = useState(() => localStorage.getItem('bidora-token') || '');
    const [latestBid, setLatestBid] = useState(null);
    const active = auctions.find(a => a.id === selected) || auctions[0] || null;
    const canBid = user?.role === 'BIDDER';
    const canCreate = user?.role === 'AUCTIONEER' || user?.role === 'ADMIN';
    const loadAuctions = async () => {
        setApiStatus('loading');
        try {
            const res = await fetch(`${API}/api/auctions`);
            if (!res.ok) throw new Error(`Máy chủ trả về ${res.status}`);
            const data = await res.json();
            if (!Array.isArray(data)) throw new Error('Dữ liệu phiên đấu giá không hợp lệ.');
            setAuctions(data.map(fromApi));
            setApiMode(true);
            setApiStatus('connected');
            setApiError('');
        } catch (err) {
            setApiMode(false);
            setApiStatus('offline');
            setApiError(err.message || 'Không thể kết nối máy chủ.');
        }
    };
    useEffect(() => {
        localStorage.removeItem('bidora-auctions');
        localStorage.removeItem('bidora-my-bids');
        loadAuctions();
    }, []);
    useEffect(() => {
        if (!realTime) return;
        const t = setInterval(() => setTicks(v => v + 1), 1000);
        return () => clearInterval(t);
    }, [realTime]);
    useEffect(() => {
        if (!apiMode) return;
        if (!apiToken) {
            setUser(null);
            setMine([]);
            localStorage.removeItem('bidora-user');
            return;
        }
        let live = true;
        const headers = {Authorization: `Bearer ${apiToken}`};
        fetch(`${API}/api/me`, {headers}).then(r => {
            if (!r.ok) throw new Error('Phiên đăng nhập đã hết hạn.');
            return r.json();
        }).then(u => {
            if (!live) return;
            setUser(u);
            localStorage.setItem('bidora-user', JSON.stringify(u));
            const path = u.role === 'AUCTIONEER' ? '/api/auctioneer/bids' : u.role === 'ADMIN' ? '/api/admin/bids' : '/api/me/bids';
            return fetch(`${API}${path}`, {headers}).then(r => {
                if (!r.ok) throw new Error('Không tải được lịch sử đấu giá.');
                return r.json();
            }).then(rows => {
                if (live) setMine(rows.map(b => ({
                    id: b.id,
                    auctionId: b.auctionId,
                    name: b.auctionName,
                    bidderId: b.bidder?.id,
                    bidderName: b.bidder?.name,
                    price: Number(b.amount),
                    time: b.placedAt,
                    result: 'Đã trả giá'
                })));
            });
        }).catch(() => {
            if (!live) return;
            setUser(null);
            setMine([]);
            localStorage.removeItem('bidora-user');
            localStorage.removeItem('bidora-token');
            setApiToken('');
        }).finally(() => {
        });
        return () => {
            live = false
        };
    }, [apiMode, apiToken]);
    useEffect(() => {
        if (!apiMode || !realTime || !active?.id) return;
        let socket;
        try {
            socket = new WebSocket(API.replace(/^http/, 'ws') + '/ws-native');
            socket.onopen = () => socket.send('CONNECT\naccept-version:1.2\nheart-beat:0,0\n\n\u0000');
            socket.onmessage = e => {
                const frame = String(e.data);
                if (frame.startsWith('CONNECTED')) socket.send(`SUBSCRIBE\nid:auction-${active.id}\ndestination:/topic/auctions/${active.id}\nack:auto\n\n\u0000`);
                const body = frame.slice(frame.indexOf('\n\n') + 2).replace(/\u0000/g, '');
                try {
                    const payload = JSON.parse(body);
                    if (payload.auction?.id === active.id) setAuctions(xs => xs.map(a => a.id === active.id ? fromApi(payload.auction) : a));
                    if (payload.bid?.auctionId === active.id) setLatestBid(payload.bid);
                } catch {
                }
            };
        } catch {
        }
        return () => {
            try {
                socket?.close()
            } catch {
            }
        };
    }, [apiMode, realTime, active?.id]);
    useEffect(() => {
        if (toast) {
            const t = setTimeout(() => setToast(''), 2800);
            return () => clearTimeout(t);
        }
    }, [toast]);
    const filtered = useMemo(() => auctions.filter(a => (category === 'Tất cả' || a.category === category) && `${a.name} ${a.maker} ${a.category}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'popular' ? b.bids - a.bids : (a.ends || Infinity) - (b.ends || Infinity)), [auctions, category, search, sort]);
    const changePage = p => {
        setPage(p);
        setMobileNav(false);
    };
    const openAuth = mode => {
        setAuthMode(mode);
        setModal('login');
    };
    const openLogin = () => openAuth('login');
    const detail = a => {
        setSelected(a.id);
        setBidValue(String(a.price + (a.increment || Math.max(1, Math.round(a.price * .01)))));
        changePage('Theo dõi giá');
    };
    const placeBid = async () => {
        if (!user) {
            openLogin();
            return;
        }
        if (!canBid) {
            setToast('Vai trò Người tổ chức không được trả giá cho phiên đấu.');
            return;
        }
        if (!apiMode || !apiToken) {
            setToast('Backend chưa kết nối. Hãy thử tải lại dữ liệu.');
            return;
        }
        if (!active) return;
        const n = Number(bidValue);
        const minimum = active.price + (active.increment || 1);
        if (!Number.isFinite(n) || n < minimum) return setToast(`Giá trả tối thiểu ${fmt(minimum)}`);
        try {
            const res = await fetch(`${API}/api/auctions/${active.id}/bids`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json', Authorization: `Bearer ${apiToken}`},
                body: JSON.stringify({amount: n})
            });
            const data = await res.json();
            if (!res.ok) throw Error(data.message || 'Không thể đặt giá.');
            const updated = await fetch(`${API}/api/auctions/${active.id}`).then(r => r.json());
            setAuctions(xs => xs.map(a => a.id === active.id ? fromApi(updated) : a));
            setLatestBid(data);
            setToast('Đặt giá thành công.');
            const rows = await fetch(`${API}/api/me/bids`, {headers: {Authorization: `Bearer ${apiToken}`}}).then(r => r.ok ? r.json() : []);
            setMine(rows.map(b => ({
                id: b.id,
                auctionId: b.auctionId,
                name: b.auctionName,
                bidderId: b.bidder?.id,
                bidderName: b.bidder?.name,
                price: Number(b.amount),
                time: b.placedAt,
                result: 'Đã trả giá'
            })));
        } catch (err) {
            setToast(err.message || 'Không thể đặt giá.');
        }
    };
    const createAuction = async e => {
        e.preventDefault();
        if (!canCreate) {
            if (!user) openLogin(); else setToast('Chỉ Auctioneer hoặc Administrator được tạo phiên.');
            return;
        }
        if (!apiMode || !apiToken) {
            setToast('Backend chưa kết nối. Hãy thử tải lại dữ liệu.');
            return;
        }
        const f = new FormData(e.currentTarget);
        const start = Number(f.get('start'));
        const hours = Number(f.get('hours'));
        const now = new Date();
        const auction = {
            name: f.get('name'),
            category: f.get('category'),
            maker: f.get('maker') || 'Khác',
            startingPrice: start,
            bidIncrement: Math.max(1, Math.round(start * .01)),
            imageUrl: f.get('image') || null,
            description: f.get('description') || '',
            location: 'Việt Nam',
            startsAt: now.toISOString(),
            endsAt: new Date(now.getTime() + hours * 3600 * 1000).toISOString()
        };
        try {
            const res = await fetch(`${API}/api/auctions`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json', Authorization: `Bearer ${apiToken}`},
                body: JSON.stringify(auction)
            });
            const data = await res.json();
            if (!res.ok) throw Error(data.message || 'Không thể tạo phiên.');
            const a = fromApi(data);
            setAuctions(x => [a, ...x]);
            setModal('');
            setToast('Đã tạo phiên đấu giá mới.');
            detail(a);
        } catch (err) {
            setToast(err.message || 'Không thể tạo phiên.');
        }
    };
    const accountSubmit = async e => {
        e.preventDefault();
        if (!apiMode) {
            setToast('Backend chưa kết nối. Hãy thử tải lại trang.');
            return;
        }
        const f = new FormData(e.currentTarget);
        try {
            const registering = authMode === 'register';
            const res = await fetch(`${API}/api/auth/${registering ? 'register' : 'login'}`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(registering ? {
                    name: f.get('name'),
                    email: f.get('email'),
                    password: f.get('password'),
                    role: f.get('role')
                } : {email: f.get('email'), password: f.get('password')})
            });
            const data = await res.json();
            if (!res.ok) throw Error(data.message || 'Không thể xác thực tài khoản.');
            localStorage.setItem('bidora-token', data.token);
            setApiToken(data.token);
            setUser(data.user);
            localStorage.setItem('bidora-user', JSON.stringify(data.user));
            setModal('');
            setToast(`Chào mừng ${data.user.name}!`);
        } catch (err) {
            setToast(err.message || 'Không thể xác thực tài khoản.');
        }
    };

    return <div className="app-shell">
        <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}><a className="brand" href="#" onClick={e => {
            e.preventDefault();
            changePage('Tổng quan')
        }}><span className="brand-mark"><Gavel size={19}/></span><span>DG<small>AUCTION HOUSE</small></span></a>
            {/*<div className="workspace"><div className="workspace-logo">B</div><div><b>DG Việt Nam</b><small>Không gian cá nhân</small></div><ChevronDown size={15}/></div>*/}
            <div className="nav-label">MENU CHÍNH</div>
            <nav
                className="nav-list">{[[LayoutDashboard, 'Tổng quan'], [Grid2X2, 'Khám phá'], [Activity, 'Theo dõi giá'], [Trophy, 'Kết quả đấu giá'], [Wallet, 'Lịch sử đấu giá'], [Bell, 'Thông báo']].map(([Icon, n]) =>
                <button className={`nav-item ${page === n ? 'active' : ''}`} key={n} onClick={() => changePage(n)}><Icon
                    size={18}/><span>{n}</span>{n === 'Khám phá' && <span
                    className="nav-count">{auctions.filter(a => a.status === 'live').length}</span>}{n === 'Thông báo' && mine.length > 0 &&
                    <span className="nav-count">{mine.length}</span>}</button>)}</nav>
            {user && <>
                <div className="nav-label nav-label-spaced">QUẢN LÝ</div>
                <nav className="nav-list">{(canCreate || canBid) &&
                    <button className={`nav-item ${page === 'Tài sản của tôi' ? 'active' : ''}`}
                            onClick={() => changePage('Tài sản của tôi')}><UserRound
                        size={18}/><span>{canCreate ? 'Phiên của tôi' : 'Tài sản của tôi'}</span>
                    </button>}{user?.role === 'ADMIN' &&
                    <button className={`nav-item ${page === 'Quản trị' ? 'active' : ''}`}
                            onClick={() => changePage('Quản trị')}><ShieldCheck
                        size={18}/><span>Quản trị hệ thống</span></button>}</nav>
            </>}
        </aside>
        {mobileNav && <div className="mobile-scrim" onClick={() => setMobileNav(false)}/>}
        <main className="main-area">
            <header className="topbar">
                <button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)}><Menu size={20}/></button>
                <div className="breadcrumbs">Trang chủ <span>/</span> <b>{page}</b></div>
                <div className="top-actions">
                    <button className={`live-pill ${apiStatus === 'offline' ? 'api-offline' : ''}`}
                            onClick={loadAuctions} title={apiError || 'Tải lại dữ liệu'}><i
                        className={apiStatus === 'connected' ? '' : 'offline-dot'}/>{apiStatus === 'loading' ? 'Đang kết nối' : apiStatus === 'connected' ? 'API đã kết nối' : 'Backend ngắt kết nối · Tải lại'}
                    </button>
                    <button className="icon-btn notification" onClick={() => changePage('Thông báo')}><Bell size={18}/>
                    </button>
                    <div className="top-divider"/>
                    <button className="top-user" onClick={() => user ? changePage('Tài khoản') : openLogin()}>
                        <div className="avatar small-avatar">{user?.name?.[0] || 'K'}</div>
                        <span>{user?.name || 'Đăng nhập'}</span><ChevronDown size={14}/></button>
                </div>
            </header>
            <div className="page-content">{apiStatus === 'offline' &&
                <div className="backend-alert"><b>Không thể tải dữ liệu từ máy chủ.</b><span>{apiError}</span>
                    <button className="btn-secondary" onClick={loadAuctions}>Thử kết nối lại</button>
                </div>}{page === 'Tổng quan' &&
                <Dashboard auctions={auctions} mine={mine} detail={detail} go={changePage} ticks={ticks}
                           create={() => setModal('create')} user={user} canCreate={canCreate}
                           apiStatus={apiStatus}/ >}{page === 'Khám phá' &&
                    <Explore auctions={filtered} search={search} setSearch={setSearch} category={category}
                             setCategory={setCategory} sort={sort} setSort={setSort} detail={detail}
                             create={() => setModal('create')} canCreate={canCreate}
                             ticks={ticks}/ >}{page === 'Theo dõi giá' && (active ?
                        <AuctionDetail auction={active} ticks={ticks} bidValue={bidValue} setBidValue={setBidValue}
                                       placeBid={placeBid} realTime={realTime} setRealTime={setRealTime}
                                       back={() => changePage('Khám phá')} latestBid={latestBid} canBid={canBid}
                                       user={user} login={() => openLogin()}/> :
                        <EmptyState icon={Activity} title="Chưa có phiên để theo dõi"
                                    message={apiStatus === 'loading' ? 'Đang tải các phiên đấu giá…' : 'Phiên đấu giá sẽ xuất hiện khi backend có dữ liệu.'}
                                    action={() => changePage('Khám phá')}
                                    actionText="Khám phá đấu giá"/>)}{page === 'Kết quả đấu giá' &&
                        <AuctionResults auctions={auctions} detail={detail}
                                        go={changePage}/>}{page === 'Lịch sử đấu giá' &&
                        <History mine={mine} auctions={auctions} detail={detail} user={user}
                                 login={() => openLogin()}/ >}{page === 'Thông báo' &&
                            <Notifications mine={mine} auctions={auctions} detail={detail}
                                           user={user}/>}{page === 'Tài khoản' && user &&
                            <Account user={user} logout={() => {
                                fetch(API + '/api/auth/logout', {
                                    method: 'POST',
                                    headers: {Authorization: 'Bearer ' + apiToken}
                                }).catch(() => {
                                });
                                setUser(null);
                                setMine([]);
                                setApiToken('');
                                localStorage.removeItem('bidora-user');
                                localStorage.removeItem('bidora-token');
                                changePage('Tổng quan');
                                setToast('Bạn đã đăng xuất.')
                            }}/>}{page === 'Tài sản của tôi' &&
                            <MyAssets auctions={auctions} mine={mine} create={() => setModal('create')} detail={detail}
                                      user={user} canCreate={canCreate} login={() => openLogin()}
                                      go={() => changePage('Khám phá')}/ >}{page === 'Quản trị' && user?.role === 'ADMIN' &&
                                <Admin auctions={auctions} setAuctions={setAuctions} setToast={setToast}
                                       apiMode={apiMode} apiToken={apiToken} currentUserId={user.id}/>}</div>
                            </main>
                        {modal==='create'&&<Modal title="Tạo phiên đấu giá" close={()=>setModal('')}>
                            <form className="form-grid" onSubmit={createAuction}><label className="span-two">Tên tài sản<input
                                name="name" required placeholder="Ví dụ: Rolex Submariner Date"/></label><label>Danh mục<select
                                name="category">{['Đồng hồ', 'Máy ảnh', 'Thời trang', 'Bất động sản', 'Nghệ thuật', 'Khác'].map(x =>
                                <option>{x}</option>)}</select></label><label>Thương hiệu / xuất xứ<input name="maker"
                                                                                                          placeholder="Ví dụ: Rolex"/></label><label>Giá
                                khởi điểm (₫)<input name="start" type="number" min="1000" required
                                                    placeholder="10000000"/></label><label>Thời lượng (giờ)<input
                                name="hours" type="number" min="1" max="720" defaultValue="24" required/></label><label
                                className="span-two">URL hình ảnh<input name="image" placeholder="https://..."/></label><label
                                className="span-two">Mô tả tài sản<textarea name="description" rows="3"
                                                                            placeholder="Mô tả tình trạng, xuất xứ, giấy tờ…"/></label>
                                <div className="span-two modal-actions">
                                    <button type="button" className="btn-secondary" onClick={() => setModal('')}>Hủy
                                    </button>
                                    <button className="btn-primary"><Plus size={16}/> Tạo phiên đấu giá</button>
                                </div>
                            </form>
                        </Modal>}
                    {modal==='login'&&<Modal title={authMode==='register'?'Tạo tài khoản DG':'Đăng nhập'}
                             close={() => setModal('')}>
                        <div className="auth-modal-intro">
                            <b>{authMode === 'register' ? 'Tạo tài khoản mới' : 'Chào mừng bạn trở lại'}</b>
                            <p>{authMode === 'register' ? 'Chọn vai trò phù hợp để bắt đầu sử dụng DG.' : 'Đăng nhập để tiếp tục tham gia các phiên đấu giá.'}</p>
                        </div>
                        <div className="auth-mode-tabs">
                            <button type="button" className={authMode === 'login' ? 'selected' : ''}
                                    onClick={() => setAuthMode('login')}>Đăng nhập
                            </button>
                            <button type="button" className={authMode === 'register' ? 'selected' : ''}
                                    onClick={() => setAuthMode('register')}>Đăng ký
                            </button>
                        </div>
                        <form key={authMode} className="form-grid auth-form"
                              onSubmit={accountSubmit}>{authMode === 'register' &&
                            <label className="span-two">Họ và tên<input name="name" autoComplete="name"
                                                                        placeholder="Nguyễn Minh Anh"
                                                                        required/></label>}<label className="span-two">Email<input
                            name="email" type="email" autoComplete="email" placeholder="ban@email.com"
                            required/></label><label className="span-two">Mật khẩu<input name="password" type="password"
                                                                                         autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                                                                                         placeholder={authMode === 'register' ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu của bạn'}
                                                                                         required
                                                                                         minLength={authMode === 'register' ? 8 : 1}/></label>{authMode === 'register' &&
                            <label className="span-two">Vai trò tài khoản<select name="role" defaultValue="BIDDER"
                                                                                 required>
                                <option value="BIDDER">Bidder — tham gia trả giá</option>
                                <option value="AUCTIONEER">Auctioneer — đăng và quản lý phiên</option>
                            </select><small className="auth-role-note">Vai trò Admin chỉ được cấp bởi quản trị
                                viên.</small></label>}
                            <div className="span-two modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setModal('')}>Đóng
                                </button>
                                <button
                                    className="btn-primary">{authMode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập'}
                                    <ArrowRight size={15}/></button>
                            </div>
                            <div
                                className="span-two auth-note">{apiMode ? (authMode === 'register' ? 'Khi đăng ký, bạn sẽ được cấp đúng vai trò đã chọn.' : 'Chưa có tài khoản? Chọn tab Đăng ký phía trên.') : 'Máy chủ chưa kết nối. Không thể xác thực tài khoản lúc này.'}</div>
                        </form>
                    </Modal>}
                {toast&&<div className="toast"><span><Check size={16}/></span>{toast}
                <button onClick={() => setToast('')}><X size={15}/></button>
            </div>
            }
    </div>;
}
function EmptyState({
    icon:Icon, title, message, action, actionText
}){
    return <div className="empty-state"><Icon size={27}/><b>{title}</b><span>{message}</span>{action &&
        <button className="btn-secondary" onClick={action}>{actionText || 'Tiếp tục'}</button>}</div>
}
function Dashboard({
    auctions, mine, detail, go, ticks, create, user, canCreate, apiStatus
}) {
    const live = auctions.filter(a => a.status === 'live');
    const totalBids = auctions.reduce((sum, a) => sum + a.bids, 0);
    const currentValue = live.reduce((sum, a) => sum + a.price, 0);
    return <>
        <section className="welcome-row">
            <div>
                <div className="eyebrow"><Sparkles size={14}/> {new Intl.DateTimeFormat('vi-VN', {
                    weekday: 'long',
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric'
                }).format(new Date()).toLocaleUpperCase('vi-VN')}</div>
                <h1>Xin chào{user?.name ? `, ${user.name}` : ''}<span className="wave"> ✦</span></h1><p>Dữ liệu phiên
                đấu giá và lượt trả giá được tải trực tiếp từ hệ thống.</p></div>
            {canCreate && <button className="btn-primary" onClick={create}><Plus size={17}/> Đăng tài sản</button>}
        </section>
        <section
            className="stat-grid">{[[Activity, 'Phiên đang diễn ra', live.length, 'Đang mở trên hệ thống', 'blue'], [TrendingUp, 'Tổng lượt trả giá', totalBids, 'Dữ liệu từ các phiên hiện có', 'purple'], [Wallet, 'Giá trị giá hiện tại', fmt(currentValue), 'Của các phiên đang mở', 'green'], [Clock3, user?.role === 'AUCTIONEER' ? 'Lượt trả giá phiên của bạn' : 'Lượt trả giá của bạn', mine.length, 'Lấy từ lịch sử tài khoản', 'orange']].map(([I, l, v, h, c], i) =>
            <div className="stat-card" key={l}>
                <div className={`stat-icon ${c}`}><I size={18}/></div>
                <div className="stat-label">{l}</div>
                <strong className={i === 2 ? 'stat-money' : ''}>{v}</strong>
                <div className="stat-hint"><span className="muted-hint">{h}</span></div>
            </div>)}</section>
        {live.length > 0 && <section className="feature-banner">
            <div className="banner-content"><span className="banner-kicker"><span/> PHIÊN ĐANG DIỄN RA</span>
                <h2>{live[0].name}</h2><p>{live[0].category} · {live[0].maker}</p>
                <button onClick={() => detail(live[0])}>Theo dõi phiên <ArrowRight size={16}/></button>
            </div>
            {live[0].image && <img className="banner-image" src={live[0].image} alt=""/>}
            <div className="banner-overlay"/>
            <div className="banner-bid"><span>GIÁ HIỆN TẠI</span><b>{fmt(live[0].price)}</b><small>{live[0].bids} lượt
                trả giá</small></div>
        </section>}{auctions.length > 0 ? <section className="section-block">
            <div className="section-heading">
                <div>
                    <div className="section-kicker">DỮ LIỆU HỆ THỐNG</div>
                    <h2>Các phiên đấu giá</h2></div>
                <button className="text-link" onClick={() => go('Khám phá')}>Xem tất cả <ArrowRight size={15}/></button>
            </div>
            <div className="auction-grid">{auctions.slice(0, 3).map(a => <AuctionCard key={a.id} auction={a}
                                                                                      onClick={() => detail(a)}
                                                                                      ticks={ticks}/>)}</div>
        </section> :
        <EmptyState icon={Activity} title={apiStatus === 'loading' ? 'Đang tải phiên đấu giá' : 'Chưa có phiên đấu giá'}
                    message={apiStatus === 'offline' ? 'Hãy kiểm tra kết nối backend rồi thử tải lại.' : 'Các phiên được tạo sẽ hiển thị tại đây.'}
                    action={() => go('Khám phá')} actionText="Mở khám phá"/>}{user &&
        <section className="section-block">
            <div className="section-heading">
                <div>
                    <div className="section-kicker">TÀI KHOẢN ĐANG ĐĂNG NHẬP</div>
                    <h2>Lịch sử hoạt động gần đây</h2></div>
                <button className="text-link" onClick={() => go('Lịch sử đấu giá')}>Xem lịch sử <ArrowRight size={15}/>
                </button>
            </div>
            <HistoryTable mine={mine.slice(0, 4)} auctions={auctions} detail={detail} user={user}/></section>}</>
}
function Explore({
    auctions, search, setSearch, category, setCategory, sort, setSort, detail, create, canCreate, ticks
}){
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">CHỢ ĐẤU GIÁ DG</div>
                <h1>Khám phá đấu giá</h1><p>Tìm kiếm phiên đấu giá đang có trên hệ thống.</p></div>
            {canCreate && <button className="btn-primary" onClick={create}><Plus size={17}/> Đăng tài sản</button>}
        </section>
        <div className="explore-tools">
            <div className="search-field"><Search size={17}/><input value={search}
                                                                    onChange={e => setSearch(e.target.value)}
                                                                    placeholder="Tìm tài sản, thương hiệu…"/></div>
            <div className="sort-field"><ArrowDownUp size={16}/><select value={sort}
                                                                        onChange={e => setSort(e.target.value)}>
                <option value="ending">Sắp kết thúc</option>
                <option value="popular">Nhiều lượt đấu</option>
                <option value="price">Giá thấp đến cao</option>
            </select></div>
        </div>
        <div className="category-row"><ListFilter
            size={16}/>{['Tất cả', 'Đồng hồ', 'Máy ảnh', 'Thời trang', 'Bất động sản', 'Nghệ thuật'].map(c => <button
            className={`category-chip ${category === c ? 'selected' : ''}`} key={c}
            onClick={() => setCategory(c)}>{c}</button>)}</div>
        <div className="result-count">Hiển thị <b>{auctions.length}</b> phiên đấu
            giá {category !== 'Tất cả' && <>trong <b>{category}</b></>}</div>
        {auctions.length ?
            <div className="auction-grid explore-grid">{auctions.map(a => <AuctionCard key={a.id} auction={a}
                                                                                       onClick={() => detail(a)}
                                                                                       ticks={ticks}/>)}</div> :
            <div className="empty-state"><Search size={26}/><b>Không có phiên phù
                hợp</b><span>{search || category !== 'Tất cả' ? 'Thử thay đổi từ khóa hoặc danh mục.' : 'Các phiên có trong backend sẽ hiển thị tại đây.'}</span>
            </div>}</>
}
function AuctionCard({
    auction:a, onClick, ticks
}) {
    const left = Math.max(0, a.ends - ticks);
    const live = a.status === 'live';
    return <button className="auction-card" onClick={onClick}>
        <div className="card-image-wrap">{a.image ? <img src={a.image} alt={a.name}/> :
            <div className="no-image">Chưa có hình ảnh</div>}{live ?
            <span className="card-live"><i/> ĐANG ĐẤU</span> : a.status === 'scheduled' ?
                <span className="card-ended">SẮP DIỄN RA</span> : <span className="card-ended">ĐÃ KẾT THÚC</span>}<span
            className="card-fav" onClick={e => {
            e.stopPropagation();
            e.currentTarget.classList.toggle('fav-on')
        }}><Heart size={17}/></span></div>
        <div className="card-content">
            <div className="card-category">{a.category}<span>·</span>{a.maker}</div>
            <h3>{a.name}</h3>
            <div className="card-price-label">GIÁ HIỆN TẠI</div>
            <div className="card-price-row"><strong>{fmt(a.price)}</strong><span><Gavel size={13}/> {a.bids}</span>
            </div>
            <div className="card-footer"><span><Clock3
                size={14}/>{a.status === 'scheduled' ? `Bắt đầu sau ${timeLeft(left)}` : timeLeft(left)}</span><span
                className="card-link">Chi tiết <ArrowRight size={14}/></span></div>
        </div>
    </button>
}
function AuctionDetail({
    auction:a, ticks, bidValue, setBidValue, placeBid, realTime, setRealTime, back, latestBid, canBid, user, login
}) {
    const [range, setRange] = useState('1D');
    const [chart, setChart] = useState([]);
    const [bids, setBids] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [showAll, setShowAll] = useState(false);
    useEffect(() => {
        let alive = true;
        setLoadingHistory(true);
        Promise.all([fetch(API + '/api/auctions/' + a.id + '/chart'), fetch(API + '/api/auctions/' + a.id + '/bids')]).then(async ([chartRes, bidRes]) => {
            if (!chartRes.ok || !bidRes.ok) throw new Error('Không tải được lịch sử trả giá.');
            return Promise.all([chartRes.json(), bidRes.json()]);
        }).then(([points, rows]) => {
            if (!alive) return;
            setChart(points.map(p => ({
                at: p.time,
                time: new Date(p.time).toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit'}),
                price: Number(p.price)
            })));
            setBids(rows);
        }).catch(() => {
            if (alive) {
                setChart([]);
                setBids([]);
            }
        }).finally(() => {
            if (alive) setLoadingHistory(false);
        });
        return () => {
            alive = false
        };
    }, [a.id]);
    useEffect(() => {
        if (!latestBid || latestBid.auctionId !== a.id) return;
        setBids(rows => [latestBid, ...rows.filter(b => b.id !== latestBid.id)]);
        setChart(rows => [...rows, {
            at: latestBid.placedAt,
            time: new Date(latestBid.placedAt).toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit'}),
            price: Number(latestBid.amount)
        }].sort((x, y) => Date.parse(x.at) - Date.parse(y.at)));
    }, [latestBid, a.id]);
    const next = a.price + (a.increment || 1);
    const visibleChart = chart.filter(p => {
        if (range === 'ALL') return true;
        const span = range === '1D' ? 86400000 : range === '1W' ? 604800000 : 2592000000;
        return Date.now() - Date.parse(p.at) <= span;
    });
    const participantCount = new Set(bids.map(b => b.bidder?.id).filter(Boolean)).size;
    const recent = showAll ? bids : bids.slice(0, 3);
    const statusLabel = a.status === 'live' ? 'ĐANG DIỄN RA' : a.status === 'scheduled' ? 'SẮP DIỄN RA' : 'ĐÃ KẾT THÚC';
    const mayPlaceBid = canBid && a.status === 'live' && a.ownerId !== user?.id;
    return <>
        <button className="back-link" onClick={back}>← Quay lại danh sách</button>
        <div className="detail-title">
            <div>
                <div className="section-kicker">{a.category.toUpperCase()} <span
                    className="slash">/</span> {a.maker.toUpperCase()}</div>
                <h1>{a.name}</h1><p>Đăng bởi <b>{a.seller}</b> · {a.location}</p></div>
            <span
                className={'detail-status ' + (a.status === 'live' ? 'status-live' : 'status-ended')}><i/>{statusLabel}</span>
        </div>
        <div className="detail-layout">
            <div className="detail-main">
                <div className="detail-photo">{a.image ? <img src={a.image} alt={a.name}/> :
                    <div className="no-image">Chưa có hình ảnh</div>}</div>
                <div className="chart-panel">
                    <div className="chart-heading">
                        <div>
                            <div className="section-kicker">BIẾN ĐỘNG GIÁ</div>
                            <h2>Lịch sử trả giá</h2></div>
                        <div className="chart-right"><span className="realtime-switch"><i
                            className={realTime ? 'on' : ''}/>{realTime ? 'Realtime' : 'Tạm dừng'}
                            <button onClick={() => setRealTime(!realTime)}
                                    aria-label="Bật tắt cập nhật thời gian thực"/></span>
                            <div className="range-tabs">{['1D', '1W', '1M', 'ALL'].map(x => <button
                                className={range === x ? 'selected' : ''} onClick={() => setRange(x)}
                                key={x}>{x}</button>)}</div>
                        </div>
                    </div>
                    <div className="chart-summary">
                        <strong>{fmt(a.price)}</strong><span>{a.start ? ((a.price - a.start) / a.start * 100 >= 0 ? '↗ ' : '↘ ') + Math.abs((a.price - a.start) / a.start * 100).toFixed(1) + '%' : ''}
                        <small>so với giá khởi điểm</small></span></div>
                    <div className="chart-wrap">{loadingHistory ?
                        <div className="chart-empty">Đang tải lịch sử trả giá…</div> : visibleChart.length === 0 ?
                            <div className="chart-empty">Chưa có lượt trả giá trong khoảng thời gian này.</div> :
                            <ResponsiveContainer width="100%" height="100%"><AreaChart data={visibleChart} margin={{
                                top: 12,
                                right: 12,
                                left: 0,
                                bottom: 0
                            }}>
                                <defs>
                                    <linearGradient id="bidGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#5475ed" stopOpacity={.2}/>
                                        <stop offset="90%" stopColor="#5475ed" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid stroke="#edf0f6" vertical={false}/><XAxis dataKey="time" axisLine={false}
                                                                                         tickLine={false} tick={{
                                fill: '#98a0b2',
                                fontSize: 11
                            }} dy={10}/><YAxis domain={['dataMin - 5000000', 'dataMax + 5000000']}
                                               tickFormatter={v => Math.round(v / 1e6) + 'tr'} axisLine={false}
                                               tickLine={false} tick={{fill: '#98a0b2', fontSize: 11}}
                                               width={47}/><Tooltip formatter={v => fmt(v)}
                                                                    labelStyle={{color: '#728098'}} contentStyle={{
                                borderRadius: 12,
                                border: '1px solid #eaedf4',
                                boxShadow: '0 8px 24px #25335612'
                            }}/><Area type="linear" dataKey="price" stroke="#5877ed" strokeWidth={2.5}
                                      fill="url(#bidGradient)" activeDot={{r: 5, stroke: '#fff', strokeWidth: 3}}
                                      dot={visibleChart.length === 1 ? {r: 4} : false}/></AreaChart></ResponsiveContainer>}</div>
                    <div className="chart-legend"><span><i/> Giá trả từ lịch sử hệ thống</span><small><Activity
                        size={13}/> {bids.length} lượt trả giá</small></div>
                </div>
                <div className="description-panel">
                    <div className="section-kicker">THÔNG TIN CHI TIẾT</div>
                    <h2>Mô tả tài sản</h2><p>{a.description || 'Người bán chưa bổ sung mô tả cho tài sản này.'}</p>
                    <div className="detail-specs">
                        <span>Danh mục <b>{a.category}</b></span><span>Người bán <b>{a.seller}</b></span><span>Khu vực <b>{a.location}</b></span><span>Lượt trả giá <b>{a.bids}</b></span>
                    </div>
                </div>
            </div>
            <aside className="bid-sidebar">
                <div className="bid-panel">
                    <div className="bid-panel-header"><span><i/> {a.status === 'live' ? 'PHIÊN TRỰC TIẾP' : statusLabel}</span><span>{a.status === 'live' ? 'LIVE' : ''}</span>
                    </div>
                    <div className="bid-time"><Clock3
                        size={16}/><span>{a.status === 'scheduled' ? 'BẮT ĐẦU SAU' : 'KẾT THÚC SAU'}</span><b>{a.status === 'ended' ? 'Đã kết thúc' : timeLeft(Math.max(0, a.ends - ticks))}</b>
                    </div>
                    <div className="bid-price-block">
                        <span>GIÁ CAO NHẤT HIỆN TẠI</span><strong>{fmt(a.price)}</strong><small>Giá khởi
                        điểm {fmt(a.start)}</small></div>
                    <div className="bid-stats"><span><Gavel
                        size={15}/><b>{a.bids}</b> lượt trả giá</span><span><UserRound
                        size={15}/><b>{participantCount}</b> người tham gia</span></div>
                    <div className="bid-divider"/>
                    {mayPlaceBid ? <><label className="bid-input-label">Giá trả của bạn</label>
                        <div className="bid-input"><input type="number" min={next} step={a.increment || 1}
                                                          value={bidValue} onChange={e => setBidValue(e.target.value)}/><span>₫</span>
                        </div>
                        <small className="minimum-bid">Giá trả tối thiểu: <b>{fmt(next)}</b></small>
                        <button className="place-bid" onClick={placeBid}><Gavel size={17}/> Đặt giá ngay <ArrowRight
                            size={16}/></button>
                    </> : !user && a.status === 'live' ?
                        <button className="place-bid" onClick={login}>Đăng nhập để trả giá <ArrowRight size={16}/>
                        </button> : <div
                            className="role-note">{a.status !== 'live' ? 'Phiên chưa mở hoặc đã kết thúc.' : a.ownerId === user?.id ? 'Người bán không thể trả giá cho tài sản của mình.' : user?.role === 'AUCTIONEER' ? 'Người tổ chức không được trả giá cho phiên đấu.' : user?.role === 'ADMIN' ? 'Tài khoản quản trị không tham gia trả giá.' : 'Chỉ Bidder được tham gia trả giá.'}</div>}
                    <div className="secure-note"><ShieldCheck size={15}/> Mọi lượt trả giá được ghi nhận trên máy chủ
                    </div>
                    <div className="bid-divider"/>
                    <div className="recent-bids-head"><b>Lượt trả giá gần đây</b><span>{bids.length} lượt</span></div>
                    <div className="recent-bids">{recent.length ? recent.map(b => <div className="recent-bid"
                                                                                       key={b.id}>
                        <div className="avatar bid-avatar">{(b.bidder?.name || '?')[0]}</div>
                        <div>
                            <b>{b.bidder?.name || 'Người tham gia'}</b><small>{new Date(b.placedAt).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                        })}</small></div>
                        <strong>{fmt(Number(b.amount))}</strong></div>) : <div
                        className="role-note">{loadingHistory ? 'Đang tải…' : 'Chưa có lượt trả giá cho phiên này.'}</div>}</div>
                    {bids.length > 3 && <button className="all-bids"
                                                onClick={() => setShowAll(v => !v)}>{showAll ? 'Thu gọn lịch sử' : 'Xem toàn bộ lịch sử'}
                        <ArrowRight size={14}/></button>}</div>
                <div className="trust-note"></div>
            </aside>
        </div>
    </>
}

function AuctionResults({
    auctions, detail, go
}){
    const ended = auctions.filter(a => a.status === 'ended');
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">KẾT QUẢ ĐÃ CÔNG BỐ</div>
                <h1>Kết quả đấu giá</h1><p>Tra cứu giá chốt, người thắng và thông tin từng phiên đã đóng.</p></div>
            <button className="btn-secondary" onClick={() => go('Khám phá')}><Search size={15}/> Xem phiên đang mở
            </button>
        </section>
        <div className="history-summary">
            <div><span>Phiên đã kết thúc</span><b>{ended.length}</b></div>
            <div><span>Có người thắng</span><b>{ended.filter(a => a.winner).length}</b></div>
            <div><span>Tổng lượt trả giá</span><b>{ended.reduce((sum, a) => sum + a.bids, 0)}</b></div>
        </div>
        {ended.length ?
            <div className="results-list">{ended.map(a => <article className="result-card" key={a.id}>{a.image ?
                <img src={a.image} alt=""/> : <div className="table-placeholder"><Gavel size={15}/></div>}
                <div className="result-copy"><span className="card-category">{a.category} · {a.maker}</span>
                    <h3>{a.name}</h3><span className="result-winner"><Trophy
                        size={14}/>{a.winner || 'Không có người thắng được công bố'}</span></div>
                <div className="result-price"><small>GIÁ
                    CHỐT</small><b>{fmt(a.price)}</b><span>{a.bids} lượt trả giá</span></div>
                <button className="row-arrow" onClick={() => detail(a)} aria-label={'Xem ' + a.name}><ArrowRight
                    size={16}/></button>
            </article>)}</div> : <EmptyState icon={Trophy} title="Chưa có phiên kết thúc"
                                             message="Kết quả sẽ xuất hiện tại đây khi phiên được đóng trên hệ thống."
                                             action={() => go('Khám phá')} actionText="Khám phá đấu giá"/>}</>
}
function Notifications({
    mine, auctions, detail, user
}){
    const [read, setRead] = useState(() => localStorage.getItem('bidora-notifications-read') === 'true');
    const markRead = () => {
        localStorage.setItem('bidora-notifications-read', 'true');
        setRead(true)
    };
    const message = user?.role === 'AUCTIONEER' ? 'Lượt trả giá đã được ghi nhận trong phiên bạn tổ chức.' : user?.role === 'ADMIN' ? 'Lượt trả giá đã được ghi nhận trên hệ thống.' : 'Lượt trả giá của bạn đã được ghi nhận.';
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">HOẠT ĐỘNG TỪ LỊCH SỬ HỆ THỐNG</div>
                <h1>Thông báo</h1><p>Các cập nhật được tổng hợp từ dữ liệu trả giá đã lưu.</p></div>
            <button className="btn-secondary" onClick={markRead}><Check size={15}/> Đánh dấu đã đọc</button>
        </section>
        {mine.length ? <div className="notifications-list">{mine.map(b => {
            const a = auctions.find(x => x.id === b.auctionId);
            return <button className={'notification-card ' + (read ? 'read' : '')} key={b.id}
                           onClick={() => a && detail(a)}><span className="notification-icon"><Gavel
                size={17}/></span><span
                className="notification-copy"><b>{message}</b><small>{b.name} · {new Date(b.time).toLocaleString('vi-VN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
            })}</small></span><strong>{fmt(b.price)}</strong><ArrowRight size={15}/></button>
        })}</div> : <EmptyState icon={Bell} title="Chưa có hoạt động trả giá"
                                message={user ? 'Khi có lượt trả giá được lưu, thông tin sẽ xuất hiện tại đây.' : 'Đăng nhập để xem hoạt động được tổng hợp từ tài khoản của bạn.'}/>}</>
}
function Account({
    user, logout
}){
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">HỒ SƠ CÁ NHÂN</div>
                <h1>Tài khoản</h1><p>Thông tin hồ sơ và trạng thái tài khoản DG của bạn.</p></div>
            <button className="btn-secondary" onClick={logout}><LogOut size={15}/> Đăng xuất</button>
        </section>
        <div className="account-panel">
            <div className="account-avatar">{user?.name?.[0] || 'A'}</div>
            <div className="account-info">
                <div className="section-kicker">THÀNH VIÊN DG</div>
                <h2>{user?.name || 'Khách truy cập'}</h2>
                <p>{user?.email || 'Đăng nhập hoặc tạo tài khoản để tham gia đấu giá.'}</p><span
                className="account-role">{user?.role || 'GUEST'}</span></div>
        </div>
        <div className="account-details">
            <div><span>Vai trò</span><b>{user?.role || 'Guest'}</b></div>
            <div><span>Trạng thái</span><b className="account-active"><i/> Hoạt động</b></div>
            <div><span>Bảo mật</span><b>Mật khẩu được mã hóa</b></div>
        </div>
    </>
}
function History({
    mine, auctions, detail, user, login
}){
    if (!user) return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">HOẠT ĐỘNG TÀI KHOẢN</div>
                <h1>Lịch sử đấu giá</h1><p>Đăng nhập để xem lịch sử được lưu trên tài khoản của bạn.</p></div>
        </section>
        <EmptyState icon={Wallet} title="Cần đăng nhập để xem lịch sử"
                    message="Lịch sử trả giá được tải từ tài khoản DG của bạn." action={login}
                    actionText="Đăng nhập"/></>;
    const scope = user.role === 'AUCTIONEER' ? 'Các phiên do bạn tổ chức' : user.role === 'ADMIN' ? 'Toàn bộ hệ thống' : 'Các lượt trả giá của bạn';
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">{scope.toUpperCase()}</div>
                <h1>Lịch sử đấu giá</h1>
                <p>{user.role === 'AUCTIONEER' ? 'Theo dõi lượt trả giá trong các phiên bạn tổ chức.' : user.role === 'ADMIN' ? 'Giám sát các lượt trả giá đã ghi nhận.' : 'Theo dõi các lượt trả giá và phiên bạn đã tham gia.'}</p>
            </div>
        </section>
        <div className="history-summary">
            <div><span>Tổng lượt trả giá</span><b>{mine.length}</b></div>
            <div><span>Số phiên</span><b>{new Set(mine.map(x => x.auctionId)).size}</b></div>
            <div>
                <span>{user.role === 'BIDDER' ? 'Giá cao nhất bạn đã trả' : 'Số người trả giá'}</span><b>{user.role === 'BIDDER' ? fmt(mine.reduce((max, x) => Math.max(max, x.price), 0)) : new Set(mine.map(x => x.bidderId).filter(Boolean)).size}</b>
            </div>
        </div>
        <HistoryTable mine={mine} auctions={auctions} detail={detail} user={user}/></>
}
function HistoryTable({
    mine, auctions, detail, user
}){
    return <div className="table-panel">
        <div className="table-head"><h3>Lượt trả giá đã ghi nhận</h3><span
            className="table-total">{mine.length} lượt</span></div>
        <div className="table-scroll">
            <table>
                <thead>
                <tr>
                    <th>TÀI SẢN</th>
                    {user?.role !== 'BIDDER' && <th>NGƯỜI TRẢ GIÁ</th>}
                    <th>GIÁ ĐÃ TRẢ</th>
                    <th>THỜI GIAN</th>
                    <th></th>
                </tr>
                </thead>
                <tbody>{mine.length ? mine.map(m => {
                    const a = auctions.find(x => x.id === m.auctionId);
                    return <tr key={m.id}>
                        <td>
                            <button className="table-item" onClick={() => a && detail(a)}>{a?.image ?
                                <img src={a.image} alt=""/> : <span className="table-placeholder"><Gavel
                                    size={15}/></span>}<span><b>{m.name || a?.name || 'Phiên đấu giá'}</b><small>{a?.category || 'Đấu giá'}</small></span>
                            </button>
                        </td>
                        {user?.role !== 'BIDDER' && <td>{m.bidderName || '—'}</td>}
                        <td className="table-money">{fmt(m.price)}</td>
                        <td>{new Date(m.time).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                        })}</td>
                        <td>
                            <button className="row-arrow" onClick={() => a && detail(a)} aria-label="Mở phiên đấu giá">
                                <ArrowRight size={15}/></button>
                        </td>
                    </tr>
                }) : <tr>
                    <td colSpan={user?.role === 'BIDDER' ? 4 : 5}>
                        <div className="table-empty">Chưa có lượt trả giá nào được ghi nhận trên tài khoản này.</div>
                    </td>
                </tr>}</tbody>
            </table>
        </div>
    </div>
}
function MyAssets({
    auctions, mine, create, detail, user, canCreate, login, go
}){
    const [tab, setTab] = useState(canCreate ? 'Đã đăng' : 'Đang tham gia');
    const own = auctions.filter(a => a.ownerId === user?.id);
    const joined = [...new Set(mine.map(x => x.auctionId))].map(id => auctions.find(a => a.id === id)).filter(Boolean);
    if (!user) return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">KHÔNG GIAN CỦA BẠN</div>
                <h1>Tài sản của tôi</h1><p>Đăng nhập để quản lý các phiên và hoạt động tài khoản.</p></div>
        </section>
        <EmptyState icon={UserRound} title="Cần đăng nhập"
                    message="Phiên đã đăng và phiên đã tham gia được lấy từ tài khoản của bạn." action={login}
                    actionText="Đăng nhập"/></>;
    const shown = tab === 'Đã đăng' ? own : joined;
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">KHÔNG GIAN CỦA BẠN</div>
                <h1>{canCreate ? 'Phiên của tôi' : 'Tài sản của tôi'}</h1>
                <p>{canCreate ? 'Quản lý phiên do bạn tổ chức và theo dõi lịch sử trả giá.' : 'Theo dõi các phiên bạn đang tham gia.'}</p>
            </div>
            {canCreate && <button className="btn-primary" onClick={create}><Plus size={17}/> Đăng tài sản</button>}
        </section>
        <div className="asset-tabs">{canCreate &&
            <button className={tab === 'Đã đăng' ? 'selected' : ''} onClick={() => setTab('Đã đăng')}>Phiên do tôi
                đăng <b>{own.length}</b></button>}
            <button className={tab === 'Đang tham gia' ? 'selected' : ''} onClick={() => setTab('Đang tham gia')}>Phiên
                đang theo dõi <b>{joined.length}</b></button>
        </div>
        {shown.length ?
            <div className="auction-grid">{shown.map(a => <AuctionCard key={a.id} auction={a} onClick={() => detail(a)}
                                                                       ticks={0}/>)}</div> : <EmptyState icon={Gavel}
                                                                                                         title={tab === 'Đã đăng' ? 'Bạn chưa tạo phiên nào' : 'Bạn chưa tham gia phiên nào'}
                                                                                                         message={tab === 'Đã đăng' && canCreate ? 'Tạo phiên đầu tiên; phiên sẽ xuất hiện tại đây sau khi máy chủ lưu thành công.' : 'Khám phá các phiên trên hệ thống để bắt đầu.'}
                                                                                                         action={tab === 'Đã đăng' && canCreate ? create : go}
                                                                                                         actionText={tab === 'Đã đăng' && canCreate ? 'Đăng tài sản' : 'Khám phá phiên'}/>}</>
}
function Admin({
    auctions, setAuctions, setToast, apiMode, apiToken, currentUserId
}) {
    const [tab, setTab] = useState('Phiên đấu giá');
    const [users, setUsers] = useState([]);
    const [categories, setCategories] = useState([]);
    const [roleDrafts, setRoleDrafts] = useState({});
    const [newCategory, setNewCategory] = useState('');
    const request = async (path, options = {}) => {
        const r = await fetch(API + '/api/admin/' + path, {
            ...options,
            headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + apiToken, ...options.headers}
        });
        if (!r.ok) {
            const e = await r.json().catch(() => ({}));
            throw Error(e.message || 'Yêu cầu thất bại (' + r.status + ')');
        }
        return r.status === 204 ? null : r.json();
    };
    useEffect(() => {
        if (!apiMode || !apiToken || tab === 'Phiên đấu giá') return;
        request(tab === 'Người dùng' ? 'users' : 'categories').then(rows => {
            if (tab === 'Người dùng') {
                setUsers(rows);
                setRoleDrafts({});
            } else setCategories(rows);
        }).catch(e => setToast(e.message));
    }, [tab, apiMode, apiToken]);
    const removeAuction = async a => {
        try {
            await request('auctions/' + a.id, {method: 'DELETE'});
            setAuctions(xs => xs.filter(x => x.id !== a.id));
            setToast('Đã gỡ phiên đấu giá.');
        } catch (e) {
            setToast(e.message);
        }
    };
    const addCategory = async e => {
        e.preventDefault();
        try {
            const c = await request('categories', {method: 'POST', body: JSON.stringify({name: newCategory})});
            setCategories(xs => [...xs, c]);
            setNewCategory('');
            setToast('Đã thêm danh mục.');
        } catch (err) {
            setToast(err.message);
        }
    };
    const deleteCategory = async c => {
        try {
            await request('categories/' + c.id, {method: 'DELETE'});
            setCategories(xs => xs.filter(x => x.id !== c.id));
            setToast('Đã xóa danh mục.');
        } catch (e) {
            setToast(e.message);
        }
    };
    const toggleUser = async u => {
        try {
            const updated = await request('users/' + u.id + '/status?enabled=' + (!u.enabled), {method: 'PATCH'});
            setUsers(xs => xs.map(x => x.id === u.id ? updated : x));
            setToast(updated.enabled ? 'Đã kích hoạt tài khoản.' : 'Đã khóa tài khoản.');
        } catch (e) {
            setToast(e.message);
        }
    };
    const changeRole = async u => {
        const role = roleDrafts[u.id] || u.role;
        if (role === u.role) return;
        try {
            const updated = await request('users/' + u.id + '/role', {method: 'PATCH', body: JSON.stringify({role})});
            setUsers(xs => xs.map(x => x.id === u.id ? updated : x));
            setRoleDrafts(x => ({...x, [u.id]: updated.role}));
            setToast('Đã cập nhật vai trò thành ' + updated.role + '.');
        } catch (e) {
            setToast(e.message);
        }
    };
    return <>
        <section className="page-title-row">
            <div>
                <div className="section-kicker">DG CONTROL CENTER</div>
                <h1>Quản trị hệ thống</h1><p>Giám sát tài sản, người dùng, vai trò và phiên đấu giá.</p></div>
            <span className="admin-role"><ShieldCheck size={15}/> QUẢN TRỊ VIÊN</span></section>
        <div className="history-summary">
            <div><span>Phiên đang chạy</span><b>{auctions.filter(a => a.status === 'live').length}</b></div>
            <div><span>Tổng phiên</span><b>{auctions.length}</b></div>
            <div><span>Tổng lượt trả giá</span><b>{auctions.reduce((x, a) => x + a.bids, 0)}</b></div>
        </div>
        <div className="asset-tabs">{['Phiên đấu giá', 'Danh mục', 'Người dùng'].map(t => <button
            className={tab === t ? 'selected' : ''} onClick={() => setTab(t)} key={t}>{t}</button>)}</div>
        {tab === 'Danh mục' && <form className="admin-add-category" onSubmit={addCategory}><input value={newCategory}
                                                                                                  onChange={e => setNewCategory(e.target.value)}
                                                                                                  placeholder="Tên danh mục mới"
                                                                                                  required/>
            <button className="btn-primary"><Plus size={15}/> Thêm danh mục</button>
        </form>}
        <div className="table-panel">
            <div className="table-head"><h3>{tab}</h3><span
                className="table-total">{tab === 'Phiên đấu giá' ? auctions.length : tab === 'Danh mục' ? categories.length : users.length} mục</span>
            </div>
            <div className="table-scroll">
                <table>{tab === 'Phiên đấu giá' ? <>
                    <thead>
                    <tr>
                        <th>TÊN TÀI SẢN</th>
                        <th>NGƯỜI BÁN</th>
                        <th>GIÁ HIỆN TẠI</th>
                        <th>TRẠNG THÁI</th>
                        <th>THAO TÁC</th>
                    </tr>
                    </thead>
                    <tbody>{auctions.map(a => <tr key={a.id}>
                        <td><span className="admin-item">{a.image ? <img src={a.image} alt=""/> :
                            <span className="table-placeholder"><Gavel
                                size={15}/></span>}<span><b>{a.name}</b><small>{a.category}</small></span></span></td>
                        <td>{a.seller}</td>
                        <td className="table-money">{fmt(a.price)}</td>
                        <td><span
                            className={'table-status ' + (a.status === 'live' ? '' : 'ended')}><i/>{a.status === 'live' ? 'Đang diễn ra' : a.status === 'scheduled' ? 'Sắp diễn ra' : 'Đã kết thúc'}</span>
                        </td>
                        <td>
                            <button className="admin-action" onClick={() => removeAuction(a)}>Gỡ phiên</button>
                        </td>
                    </tr>)}</tbody>
                </> : tab === 'Danh mục' ? <>
                    <thead>
                    <tr>
                        <th>TÊN DANH MỤC</th>
                        <th>TRẠNG THÁI</th>
                        <th>THAO TÁC</th>
                    </tr>
                    </thead>
                    <tbody>{categories.map(c => <tr key={c.id}>
                        <td className="table-money">{c.name}</td>
                        <td><span
                            className={'table-status ' + (c.active ? '' : 'ended')}><i/>{c.active ? 'Đang sử dụng' : 'Đã ẩn'}</span>
                        </td>
                        <td>
                            <button className="admin-action" onClick={() => deleteCategory(c)}>Xóa</button>
                        </td>
                    </tr>)}</tbody>
                </> : <>
                    <thead>
                    <tr>
                        <th>NGƯỜI DÙNG</th>
                        <th>EMAIL</th>
                        <th>VAI TRÒ</th>
                        <th>TRẠNG THÁI</th>
                        <th>THAO TÁC</th>
                    </tr>
                    </thead>
                    <tbody>{users.map(u => <tr key={u.id}>
                        <td className="table-money">{u.name}</td>
                        <td>{u.email}</td>
                        <td><select className="admin-role-select" value={roleDrafts[u.id] || u.role}
                                    disabled={u.id === currentUserId}
                                    onChange={e => setRoleDrafts(x => ({...x, [u.id]: e.target.value}))}>
                            <option value="BIDDER">BIDDER</option>
                            <option value="AUCTIONEER">AUCTIONEER</option>
                            <option value="ADMIN">ADMIN</option>
                        </select></td>
                        <td><span
                            className={'table-status ' + (u.enabled ? '' : 'ended')}><i/>{u.enabled ? 'Hoạt động' : 'Đã khóa'}</span>
                        </td>
                        <td>
                            <button className="admin-action" disabled={u.id === currentUserId}
                                    onClick={() => changeRole(u)}>Lưu vai trò
                            </button>
                            <button className="admin-action" disabled={u.id === currentUserId}
                                    onClick={() => toggleUser(u)}>{u.enabled ? 'Khóa' : 'Mở khóa'}</button>
                        </td>
                    </tr>)}</tbody>
                </>}</table>
            </div>
        </div>
    </>;
}
function Modal({
    title, close, children
}){
    useEffect(() => {
        const f = e => e.key === 'Escape' && close();
        window.addEventListener('keydown', f);
        return () => window.removeEventListener('keydown', f)
    }, [close]);
    return <div className="modal-scrim" onMouseDown={e => e.target === e.currentTarget && close()}>
        <div className="modal">
            <div className="modal-head"><h2>{title}</h2>
                <button className="icon-btn" onClick={close}><X size={19}/></button>
            </div>
            {children}</div>
    </div>
}

export default App;
