from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'Thiet_ke_lop_va_CSDL_Bidora.docx'
QA = ROOT / '_docx_qa'
QA.mkdir(exist_ok=True)

FONT_PATH = r'C:\Windows\Fonts\arial.ttf'
FONT_BOLD = r'C:\Windows\Fonts\arialbd.ttf'
def font(size, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_PATH, size)

NAVY = '#17365D'; BLUE = '#286090'; PALE = '#EAF1F8'; TEAL = '#DDEFEF'; GRAY = '#667085'; LINE = '#8CA3B8'

def draw_class_diagram(path):
    im = Image.new('RGB', (1800, 900), 'white'); d = ImageDraw.Draw(im)
    def box(x,y,w,h,title,attrs,methods,fill='#F7FAFD'):
        d.rounded_rectangle((x,y,x+w,y+h), radius=14, fill=fill, outline=NAVY, width=3)
        d.rounded_rectangle((x,y,x+w,y+54), radius=14, fill=NAVY)
        d.rectangle((x,y+36,x+w,y+54), fill=NAVY)
        d.text((x+w/2,y+13), title, fill='white', font=font(25,True), anchor='mt')
        yy=y+70
        for line in attrs:
            d.text((x+18,yy), line, fill='#243447', font=font(19)); yy+=29
        if methods:
            d.line((x+12,yy+3,x+w-12,yy+3),fill=LINE,width=2); yy+=15
            for line in methods:
                d.text((x+18,yy), line, fill=BLUE, font=font(18)); yy+=26
    box(60,100,430,315,'«entity» AppUser',[
        '+ id: Long {PK}', '+ name: String', '+ email: String {unique}',
        '+ passwordHash: String', '+ role: String', '+ enabled: Boolean', '+ createdAt: Instant'],[], '#F4F8FC')
    box(670,90,560,385,'«entity» Auction',[
        '+ id: Long {PK}', '+ name, category, maker: String', '+ startingPrice, currentPrice: Decimal',
        '+ bidIncrement: Decimal', '+ startsAt, endsAt: Instant', '+ status: String',
        '+ seller: AppUser [0..1]', '+ winner: AppUser [0..1]'],[
        '+ activate(): void', '+ recordBid(amount, bidder): void'], '#EDF4FA')
    box(1360,145,380,260,'«entity» Bid',[
        '+ id: Long {PK}', '+ auction: Auction [1]', '+ bidder: AppUser [1]',
        '+ amount: Decimal', '+ placedAt: Instant'],[], '#F4F8FC')
    box(60,650,430,205,'«entity» AssetCategory',[
        '+ id: Long {PK}', '+ name: String {unique}', '+ active: Boolean', '+ createdAt: Instant'],[], '#F4F8FC')
    # Seller / winner are distinct associations to the same user class.
    d.text((500,148),'seller  0..* → 0..1',fill=GRAY,font=font(18,True))
    d.line((490,195,670,195), fill=BLUE, width=4); d.polygon([(670,195),(653,186),(653,204)], fill=BLUE)
    d.text((500,330),'winner  0..* → 0..1',fill=GRAY,font=font(18,True))
    d.line((490,375,670,375), fill=BLUE, width=4); d.polygon([(670,375),(653,366),(653,384)], fill=BLUE)
    # Auction-to-bid association; label is positioned above the connector.
    d.text((1245,120),'Auction 1 → 0..* Bid',fill=GRAY,font=font(18,True))
    d.line((1230,255,1360,255),fill=BLUE,width=4); d.polygon([(1360,255),(1343,246),(1343,264)],fill=BLUE)
    # Bidder association routes below the classes to avoid crossing attributes.
    d.line((400,415,400,530),fill=BLUE,width=4); d.line((400,530,1550,530),fill=BLUE,width=4)
    d.line((1550,530,1550,405),fill=BLUE,width=4); d.polygon([(1550,405),(1541,422),(1559,422)],fill=BLUE)
    d.text((650,495),'bidder: một AppUser có thể tạo nhiều Bid',fill=GRAY,font=font(18,True))
    d.text((520,690),'Auction.category đang là chuỗi; bảng danh mục chưa có khóa ngoại.',fill=GRAY,font=font(18))
    d.text((60,875),'winner trên Auction được cập nhật cùng currentPrice sau mỗi lượt trả giá hợp lệ.',fill=GRAY,font=font(18))
    im.save(path)

def draw_er(path):
    im=Image.new('RGB',(1800,1060),'white'); d=ImageDraw.Draw(im)
    def table(x,y,w,title,rows):
        h=66+len(rows)*44
        d.rounded_rectangle((x,y,x+w,y+h),radius=12,fill='white',outline=NAVY,width=3)
        d.rounded_rectangle((x,y,x+w,y+60),radius=12,fill=NAVY)
        d.rectangle((x,y+42,x+w,y+60),fill=NAVY)
        d.text((x+w/2,y+15),title,fill='white',font=font(24,True),anchor='mt')
        for i,r in enumerate(rows):
            yy=y+70+i*44
            if i%2==0: d.rectangle((x+3,yy-4,x+w-3,yy+38),fill='#F3F7FB')
            d.text((x+16,yy),r,fill='#243447',font=font(18))
        return h
    table(60,100,500,'app_users',[
        'PK  id  BIGINT', 'name  VARCHAR(255)  NOT NULL', 'email  VARCHAR(255)  UNIQUE NOT NULL',
        'password_hash  VARCHAR(255)  NOT NULL', 'role  VARCHAR(255)  NOT NULL', 'enabled  BOOLEAN NOT NULL', 'created_at  TIMESTAMP NOT NULL'])
    table(60,670,500,'asset_categories',[
        'PK  id  BIGINT', 'name  VARCHAR(80)  UNIQUE NOT NULL', 'active  BOOLEAN NOT NULL', 'created_at  TIMESTAMP NOT NULL'])
    table(700,100,620,'auctions',[
        'PK  id  BIGINT', 'name, category, maker  VARCHAR', 'starting_price, current_price  DECIMAL(19,2)',
        'bid_increment  DECIMAL(19,2)', 'image_url, description  VARCHAR', 'seller_name, location  VARCHAR',
        'starts_at, ends_at, created_at  TIMESTAMP', 'status  VARCHAR(20)', 'FK  seller_id → app_users.id  NULL', 'FK  winner_id → app_users.id  NULL'])
    table(1430,280,340,'bids',[
        'PK  id  BIGINT', 'FK  auction_id  NOT NULL', 'FK  bidder_id  NOT NULL', 'amount  DECIMAL(19,2)', 'placed_at  TIMESTAMP'])
    # relationships (arrows point to referenced table)
    d.text((565,155),'seller_id',fill=BLUE,font=font(18,True))
    d.line((560,225,700,225),fill=BLUE,width=4); d.polygon([(700,225),(683,216),(683,234)],fill=BLUE)
    d.text((565,340),'winner_id',fill=BLUE,font=font(18,True))
    d.line((560,385,700,385),fill=BLUE,width=4); d.polygon([(700,385),(683,376),(683,394)],fill=BLUE)
    # Bid foreign keys are shown as separate paths outside the table boxes.
    d.text((1320,270),'auction_id',fill=BLUE,font=font(18,True))
    d.line((1430,380,1370,380),fill=BLUE,width=4); d.line((1370,380,1370,230),fill=BLUE,width=4); d.line((1370,230,1320,230),fill=BLUE,width=4); d.polygon([(1320,230),(1337,221),(1337,239)],fill=BLUE)
    d.text((850,620),'bidder_id',fill=BLUE,font=font(18,True))
    d.line((1500,600,1500,640),fill=BLUE,width=4); d.line((1500,640,590,640),fill=BLUE,width=4); d.line((590,640,590,320),fill=BLUE,width=4); d.line((590,320,560,320),fill=BLUE,width=4); d.polygon([(560,320),(577,311),(577,329)],fill=BLUE)
    d.text((700,720),'asset_categories hiện chưa được liên kết bằng khóa ngoại với auctions.',fill=GRAY,font=font(19,True))
    d.text((700,760),'Auction.category là chuỗi tự do (VARCHAR(80)); bảng danh mục quản lý riêng.',fill=GRAY,font=font(18))
    d.text((60,990),'Mỗi Auction có 0..n Bid; mỗi Bid gắn với đúng 1 Auction và 1 người trả giá.',fill=GRAY,font=font(18))
    im.save(path)

class_png=QA/'class_diagram.png'; er_png=QA/'er_diagram.png'
draw_class_diagram(class_png); draw_er(er_png)

doc=Document()
sec=doc.sections[0]; sec.top_margin=Inches(.65); sec.bottom_margin=Inches(.65); sec.left_margin=Inches(.72); sec.right_margin=Inches(.72)
styles=doc.styles
for name,size,color in [('Normal',10.5,'283747'),('Title',27,'000000'),('Heading 1',19,'000000'),('Heading 2',13,'000000'),('Heading 3',11,'000000')]:
    st=styles[name]; st.font.name='Arial'; st.font.size=Pt(size); st.font.color.rgb=RGBColor.from_string(color)
    st._element.rPr.rFonts.set(qn('w:eastAsia'),'Arial')
    if name!='Normal': st.font.bold=True
title_ppr=styles['Title']._element.get_or_add_pPr()
title_borders=OxmlElement('w:pBdr')
title_bottom=OxmlElement('w:bottom');title_bottom.set(qn('w:val'),'nil');title_borders.append(title_bottom)
title_ppr.append(title_borders)
styles['Normal'].paragraph_format.space_after=Pt(6)
styles['Normal'].paragraph_format.line_spacing=1.12

def shade(cell,fill):
    tcPr=cell._tc.get_or_add_tcPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),fill); tcPr.append(shd)
def borders(table):
    tblPr=table._tbl.tblPr; b=OxmlElement('w:tblBorders')
    for edge in ('top','left','bottom','right','insideH','insideV'):
        e=OxmlElement('w:'+edge); e.set(qn('w:val'),'single'); e.set(qn('w:sz'),'5'); e.set(qn('w:color'),'D9E1E8'); b.append(e)
    tblPr.append(b)
def set_repeat(row):
    trPr=row._tr.get_or_add_trPr(); e=OxmlElement('w:tblHeader'); e.set(qn('w:val'),'true'); trPr.append(e)
def table(headers,rows,widths=None,fs=9):
    t=doc.add_table(rows=1,cols=len(headers)); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
    borders(t); set_repeat(t.rows[0])
    for i,h in enumerate(headers):
        c=t.rows[0].cells[i]; c.text=h; shade(c,NAVY); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
        if widths:c.width=Inches(widths[i])
        for r in c.paragraphs[0].runs:r.font.bold=True;r.font.color.rgb=RGBColor(255,255,255);r.font.size=Pt(fs);r.font.name='Arial'
    for ri,row in enumerate(rows):
        cells=t.add_row().cells
        for i,val in enumerate(row):
            cells[i].text=str(val); cells[i].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if widths:cells[i].width=Inches(widths[i])
            if ri%2==1:shade(cells[i],'F3F7FB')
            for p in cells[i].paragraphs:
                p.paragraph_format.space_after=Pt(2);p.paragraph_format.space_before=Pt(2)
                for r in p.runs:r.font.name='Arial';r.font.size=Pt(fs);r.font.color.rgb=RGBColor.from_string('283747')
    doc.add_paragraph().paragraph_format.space_after=Pt(0)
    return t
def para(text,style=None):
    return doc.add_paragraph(text,style)
def bullet(text):
    p=doc.add_paragraph(style='List Bullet');p.paragraph_format.space_after=Pt(3);p.add_run(text);return p

# Page 1: purpose and executive overview
p=doc.add_paragraph(style='Title');p.add_run('Thiết kế lớp và cơ sở dữ liệu Bidora')
p=doc.add_paragraph();p.paragraph_format.space_after=Pt(18)
r=p.add_run('Báo cáo phân tích hệ thống đấu giá trực tuyến');r.font.size=Pt(14);r.font.color.rgb=RGBColor.from_string(BLUE.lstrip('#'))
doc.add_heading('Mục tiêu và phạm vi',level=1)
para('Tài liệu mô tả mô hình hướng đối tượng và lược đồ dữ liệu cho Bidora, dựa trên mã nguồn backend Spring Boot hiện tại. Hệ thống cho phép người bán tạo phiên, người mua đặt giá, theo dõi lịch sử và tự động kết thúc phiên. Mô hình tập trung vào các thực thể được lưu bền vững và quy tắc nghiệp vụ cốt lõi để làm cơ sở trình bày trong BTL.')
doc.add_heading('Tóm tắt thiết kế',level=1)
table(['Nội dung','Thiết kế trong hệ thống'],[
('Lớp miền chính','AppUser, Auction, Bid và AssetCategory.'),
('Bảng CSDL','app_users, auctions, bids và asset_categories.'),
('Quan hệ chính','Người dùng tạo phiên; người dùng trả giá; phiên chứa nhiều lượt trả giá.'),
('Cập nhật phiên','Mỗi lượt trả giá hợp lệ cập nhật currentPrice và winner của Auction.'),
('Công nghệ dữ liệu','JPA/Hibernate; chạy mặc định trên H2, có cấu hình PostgreSQL.')],[1.55,5.5],10)
doc.add_heading('Phạm vi và quy ước',level=1)
para('Các bảng và thuộc tính dưới đây phản ánh các entity JPA hiện có. Tên cột dạng snake_case như seller_id, current_price là quy ước ánh xạ mặc định của Hibernate. Hệ thống không khai báo migration SQL riêng; schema được Hibernate cập nhật khi khởi động.')
para('Sơ đồ dùng bội số UML: 1 là đúng một, 0..1 là tùy chọn, 0..* là không hoặc nhiều. PK là khóa chính; FK là khóa ngoại.')

# Page 2: class diagram
doc.add_page_break();doc.add_heading('1. Sơ đồ lớp',level=1)
para('Sơ đồ nhấn mạnh bốn lớp entity tham gia trực tiếp vào nghiệp vụ và quan hệ của chúng. AppUser giữ vai trò người bán, người trả giá hoặc người thắng; Auction là phiên đấu giá; Bid lưu từng lần trả giá; AssetCategory quản lý danh mục được bật hoặc tắt.')
doc.add_picture(str(class_png),width=Inches(7.0))
cap=doc.add_paragraph('Hình 1. Lớp miền và quan hệ nghiệp vụ chính');cap.alignment=WD_ALIGN_PARAGRAPH.CENTER
for r in cap.runs:r.italic=True;r.font.size=Pt(9);r.font.color.rgb=RGBColor.from_string(GRAY.lstrip('#'))
doc.add_heading('Ý nghĩa các lớp',level=2)
table(['Lớp','Vai trò trong bài toán'],[
('AppUser','Đại diện tài khoản. role phân biệt BIDDER, AUCTIONEER, ADMIN; enabled kiểm soát khả năng đăng nhập. Một tài khoản có thể bán nhiều phiên, đặt nhiều giá và thắng nhiều phiên.'),
('Auction','Đại diện tài sản được đem đấu giá và khoảng thời gian mở phiên. Lưu giá khởi điểm, giá hiện tại, bước giá, trạng thái, người bán và người đang thắng.'),
('Bid','Một lượt đặt giá đã được chấp nhận. amount và placedAt cung cấp lịch sử, bảng biểu đồ và kiểm tra diễn biến giá.'),
('AssetCategory','Danh mục tài sản có trạng thái active. Bảng này tồn tại độc lập trong triển khai hiện tại; Auction đang lưu tên danh mục dưới dạng chuỗi.')],[1.4,5.65],9)

# Page 3: class behaviors and rules
doc.add_page_break();doc.add_heading('2. Trách nhiệm lớp và quy tắc nghiệp vụ',level=1)
doc.add_heading('Hành vi chính',level=2)
table(['Thành phần','Trách nhiệm'],[
('Auction.activate()','Chuyển phiên SCHEDULED sang LIVE khi đã đến thời điểm bắt đầu.'),
('Auction.recordBid(amount, bidder)','Ghi nhận giá mới thành currentPrice và người đặt giá thành winner.'),
('Auction.close()','Chuyển phiên hết hạn sang ENDED.'),
('AuctionService.create(...)','Tạo Auction và kiểm tra thời điểm kết thúc phải sau thời điểm bắt đầu.'),
('AuctionService.placeBid(...)','Khóa bản ghi phiên, kiểm tra trạng thái/thời gian, người bán không tự trả giá và giá tối thiểu; sau đó lưu Bid và phát thông báo WebSocket.'),
('AuctionService.closeExpired()','Đóng phiên quá hạn và kích hoạt phiên đến giờ mở; AuctionScheduler gọi định kỳ mỗi 5 giây.'),
('SessionService','Tạo, tra cứu và thu hồi token đăng nhập trong bộ nhớ tiến trình; không có entity phiên đăng nhập trong CSDL.')],[2.15,4.9],9)
doc.add_heading('Luồng đặt giá',level=2)
for x in [
'Bidder gửi giá cho một Auction đang LIVE và còn thời hạn.',
'AuctionService khóa phiên để tránh hai yêu cầu đồng thời cùng ghi đè giá.',
'Giá mới phải lớn hơn hoặc bằng currentPrice + bidIncrement; người bán không được đặt giá cho phiên của mình.',
'Khi hợp lệ, hệ thống tạo Bid, cập nhật currentPrice và winner trên Auction, rồi gửi bản tin tới các kênh WebSocket của phiên.',
'Khi phiên kết thúc, trạng thái chuyển thành ENDED; winner đang lưu trên phiên là người thắng theo giá cao nhất đã được chấp nhận.']:
    bullet(x)
doc.add_heading('Thành phần hỗ trợ',level=2)
para('AuctionController và AuthController tiếp nhận API; AdminController phục vụ tác vụ quản trị. AuctionRepository, BidRepository, UserRepository và CategoryRepository truy vấn dữ liệu. Đây là lớp điều khiển/truy cập dữ liệu, không phải bảng CSDL. DTO/API model là cấu trúc trao đổi dữ liệu và cũng không được lưu thành bảng.')

# Page 4: schema diagram
doc.add_page_break();doc.add_heading('3. Lược đồ cơ sở dữ liệu',level=1)
para('Mô hình quan hệ gồm bốn bảng. Các khóa ngoại ở auctions cho người bán và người thắng; bảng bids nối một phiên với tài khoản đã trả giá. asset_categories chưa có khóa ngoại tới auctions trong mã hiện tại.')
doc.add_picture(str(er_png),width=Inches(7.0))
cap=doc.add_paragraph('Hình 2. Lược đồ quan hệ hiện được ánh xạ từ JPA');cap.alignment=WD_ALIGN_PARAGRAPH.CENTER
for r in cap.runs:r.italic=True;r.font.size=Pt(9);r.font.color.rgb=RGBColor.from_string(GRAY.lstrip('#'))
doc.add_heading('Các quan hệ',level=2)
table(['Quan hệ','Bội số','Ý nghĩa'],[
('app_users → auctions.seller_id','1 : 0..*','Một tài khoản người bán có thể tạo nhiều phiên; mỗi phiên có tối đa một người bán.'),
('app_users → auctions.winner_id','1 : 0..*','Một tài khoản có thể thắng nhiều phiên; mỗi phiên có tối đa một người thắng. FK cho phép NULL.'),
('auctions → bids','1 : 0..*','Phiên có thể chưa có lượt trả giá hoặc có nhiều lượt; mỗi Bid bắt buộc thuộc một phiên.'),
('app_users → bids','1 : 0..*','Tài khoản có thể đặt nhiều lượt; mỗi Bid bắt buộc có đúng một bidder.'),
('asset_categories → auctions','Chưa liên kết','Auction.category là VARCHAR(80), không phải FK; tên có thể không đồng nhất với asset_categories.name.')],[1.7,1.05,4.3],8.5)

# Page 5: data dictionary users and auction
doc.add_page_break();doc.add_heading('4. Giải thích các bảng và trường dữ liệu',level=1)
doc.add_heading('4.1 app_users',level=2)
para('Lưu tài khoản người dùng chung cho người mua, người bán và quản trị viên. Quyền được biểu diễn bằng role thay vì tạo riêng một bảng cho từng loại tài khoản.')
table(['Trường','Kiểu dữ liệu','Ràng buộc','Ý nghĩa'],[
('id','BIGINT','PK, tự tăng','Định danh tài khoản.'),('name','VARCHAR(255)','NOT NULL','Tên hiển thị.'),('email','VARCHAR(255)','NOT NULL, UNIQUE','Email đăng nhập, không trùng.'),('password_hash','VARCHAR(255)','NOT NULL','Mật khẩu đã băm.'),('role','VARCHAR(255)','NOT NULL','Vai trò BIDDER, AUCTIONEER hoặc ADMIN.'),('enabled','BOOLEAN','NOT NULL','Cho phép hoặc khóa tài khoản.'),('created_at','TIMESTAMP','NOT NULL','Thời điểm tạo tài khoản.')],[1.15,1.35,1.35,3.2],8)
doc.add_heading('4.2 auctions',level=2)
para('Lưu thông tin tài sản, thời gian, mức giá và trạng thái phiên. Bảng có chỉ mục idx_auction_status_end trên (status, ends_at) để hỗ trợ tìm phiên cần đóng.')
table(['Trường','Kiểu dữ liệu','Ràng buộc','Ý nghĩa'],[
('id','BIGINT','PK, tự tăng','Định danh phiên.'),('name','VARCHAR(180)','NOT NULL','Tên tài sản/phiên.'),('category','VARCHAR(80)','NOT NULL','Tên danh mục dạng chuỗi; chưa có FK.'),('maker','VARCHAR(120)','NOT NULL','Hãng hoặc nhà sản xuất.'),('starting_price','DECIMAL(19,2)','NOT NULL','Giá khởi điểm.'),('current_price','DECIMAL(19,2)','NOT NULL','Giá hợp lệ cao nhất hiện tại.'),('bid_increment','DECIMAL(19,2)','NOT NULL','Bước giá tối thiểu.'),('image_url','VARCHAR(1000)','NULL','Đường dẫn ảnh.'),('description','VARCHAR(4000)','NULL','Mô tả tài sản.'),('seller_name','VARCHAR(80)','NOT NULL','Tên người bán lưu dạng snapshot.'),('location','VARCHAR(120)','NOT NULL','Địa điểm tài sản.'),('starts_at / ends_at','TIMESTAMP','NOT NULL','Thời gian bắt đầu và kết thúc.'),('status','VARCHAR(20)','NOT NULL','SCHEDULED, LIVE hoặc ENDED.'),('seller_id','BIGINT','FK, hiện có thể NULL','Tài khoản người bán.'),('winner_id','BIGINT','FK, có thể NULL','Người đang thắng; chưa có lượt giá thì NULL.'),('created_at','TIMESTAMP','NOT NULL','Thời điểm tạo phiên.')],[1.35,1.25,1.25,3.2],7.5)

# Page 6: bid and categories, design notes
doc.add_page_break();doc.add_heading('4. Giải thích các bảng và trường dữ liệu (tiếp)',level=1)
doc.add_heading('4.3 bids',level=2)
para('Là nhật ký bất biến của các lượt trả giá được chấp nhận. Từ bảng này có thể dựng lịch sử theo phiên, lịch sử theo bidder, thống kê số lượt và dữ liệu biểu đồ giá.')
table(['Trường','Kiểu dữ liệu','Ràng buộc','Ý nghĩa'],[
('id','BIGINT','PK, tự tăng','Định danh lượt trả giá.'),('auction_id','BIGINT','FK, NOT NULL','Phiên mà lượt giá thuộc về.'),('bidder_id','BIGINT','FK, NOT NULL','Tài khoản đã đặt giá.'),('amount','DECIMAL(19,2)','NOT NULL','Mức giá của lượt trả giá.'),('placed_at','TIMESTAMP','NOT NULL','Thời điểm đặt giá.')],[1.25,1.35,1.4,3.05],8.5)
para('Chỉ mục idx_bid_auction_time trên (auction_id, placed_at) hỗ trợ tải và sắp xếp lịch sử giá theo phiên.')
doc.add_heading('4.4 asset_categories',level=2)
table(['Trường','Kiểu dữ liệu','Ràng buộc','Ý nghĩa'],[
('id','BIGINT','PK, tự tăng','Định danh danh mục.'),('name','VARCHAR(80)','NOT NULL, UNIQUE','Tên danh mục.'),('active','BOOLEAN','NOT NULL','Danh mục có đang được sử dụng hay không.'),('created_at','TIMESTAMP','NOT NULL','Thời điểm tạo danh mục.')],[1.25,1.35,1.4,3.05],8.5)
doc.add_heading('5. Ghi chú hoàn thiện thiết kế',level=1)
para('Lược đồ trên là mô hình đang chạy, phù hợp để mô tả chính xác hệ thống hiện tại. Khi hoàn thiện thiết kế CSDL cho triển khai dài hạn, có thể cân nhắc các điểm sau:')
for x in [
'Chuẩn hóa danh mục: thay auctions.category bằng category_id làm FK tới asset_categories.id để tránh nhập nhiều biến thể của cùng tên danh mục.',
'Đặt ràng buộc NOT NULL cho seller_id nếu mọi phiên bắt buộc có tài khoản người bán; entity hiện chưa khai báo optional=false cho quan hệ này.',
'Đặt giới hạn miền giá trị cho role và status, cùng CHECK (ends_at > starts_at), nếu nền tảng CSDL được chọn hỗ trợ ổn định.',
'Nếu cần nhiều tiền tệ, lưu mã tiền tệ rõ ràng thay vì giả định một đơn vị; hiện tại các trường tiền chỉ lưu giá trị DECIMAL.',
'SessionService lưu token trong RAM nên phiên đăng nhập bị mất khi khởi động lại; nếu cần đăng xuất/phiên tồn tại lâu dài, thiết kế bảng hoặc kho session riêng.',
'Thông báo giao diện hiện được phát realtime qua WebSocket; mô hình entity hiện không có bảng notification hay payment. Chỉ bổ sung các bảng này khi nghiệp vụ lưu thông báo/thanh toán được triển khai.']:
    bullet(x)
doc.add_heading('Kết luận',level=1)
para('Thiết kế cốt lõi xoay quanh Auction và Bid, với AppUser làm chủ thể tham gia. Cấu trúc này hỗ trợ luồng đấu giá, truy vết lịch sử và xác định người đang thắng; asset_categories được mô tả riêng để phản ánh đúng trạng thái mã nguồn và làm rõ hướng chuẩn hóa tiếp theo.')

# Footer with page field
for s in doc.sections:
    f=s.footer.paragraphs[0];f.alignment=WD_ALIGN_PARAGRAPH.CENTER
    r=f.add_run('Bidora  |  Thiết kế lớp và CSDL  •  ');r.font.size=Pt(8);r.font.color.rgb=RGBColor.from_string(GRAY.lstrip('#'))
    fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');f._p.append(fld)

doc.core_properties.title='Thiết kế lớp và cơ sở dữ liệu Bidora'
doc.core_properties.subject='Sơ đồ lớp, lược đồ CSDL và giải thích nghiệp vụ đấu giá trực tuyến'
doc.save(OUT)
print(OUT)
