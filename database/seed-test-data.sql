-- DG test fixtures for PostgreSQL. Re-runnable and additive; does not delete existing data.
-- All accounts created here use the password: Test1234!
BEGIN;

INSERT INTO asset_categories(name, active) VALUES
 ('Đồng hồ', TRUE), ('Máy ảnh', TRUE), ('Tác phẩm nghệ thuật', TRUE),
 ('Trang sức', TRUE), ('Đồ sưu tầm', TRUE), ('Xe và phương tiện', TRUE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO app_users(name, email, password_hash, role, enabled)
VALUES ('DG Test Admin', 'admin@dg.test', '$2a$10$LYuxuQ7N36u9/5IlVRQwo.fjf556PYNFvlG341/hvYvUyKoAjM34y', 'ADMIN', TRUE)
ON CONFLICT (email) DO NOTHING;

INSERT INTO app_users(name, email, password_hash, role, enabled)
SELECT 'DG Test Auctioneer ' || lpad(n::text, 2, '0'),
       'auctioneer' || lpad(n::text, 2, '0') || '@dg.test',
       '$2a$10$LYuxuQ7N36u9/5IlVRQwo.fjf556PYNFvlG341/hvYvUyKoAjM34y', 'AUCTIONEER', TRUE
FROM generate_series(1, 3) AS n
ON CONFLICT (email) DO NOTHING;

INSERT INTO app_users(name, email, password_hash, role, enabled)
SELECT 'DG Test Bidder ' || lpad(n::text, 2, '0'),
       'bidder' || lpad(n::text, 2, '0') || '@dg.test',
       '$2a$10$LYuxuQ7N36u9/5IlVRQwo.fjf556PYNFvlG341/hvYvUyKoAjM34y', 'BIDDER', TRUE
FROM generate_series(1, 20) AS n
ON CONFLICT (email) DO NOTHING;

WITH fixture AS (
    SELECT n,
           CASE n % 6 WHEN 0 THEN 'Đồng hồ' WHEN 1 THEN 'Máy ảnh'
             WHEN 2 THEN 'Tác phẩm nghệ thuật' WHEN 3 THEN 'Trang sức'
             WHEN 4 THEN 'Đồ sưu tầm' ELSE 'Xe và phương tiện' END AS category,
           CASE WHEN n % 3 = 0 THEN 'ENDED' WHEN n % 3 = 1 THEN 'LIVE' ELSE 'SCHEDULED' END AS status,
           (2000000 + n * 375000)::numeric(19,2) AS price
    FROM generate_series(1, 48) AS n
), timed AS (
    SELECT *,
      CASE status WHEN 'ENDED' THEN now() - interval '7 days'
        WHEN 'LIVE' THEN now() - interval '1 day' ELSE now() + interval '1 day' END AS starts_at,
      CASE status WHEN 'ENDED' THEN now() - interval '2 days'
        WHEN 'LIVE' THEN now() + interval '6 hours' ELSE now() + interval '2 days' END AS ends_at
    FROM fixture
), named AS (
    SELECT *, 'DG TEST ' || lpad(n::text, 2, '0') || ' - ' || category AS auction_name
    FROM timed
)
INSERT INTO auctions(name, category, maker, starting_price, current_price, bid_increment,
                     image_url, description, seller_name, location, starts_at, ends_at,
                     status, seller_id, created_at)
SELECT x.auction_name, x.category,
       CASE x.n % 5 WHEN 0 THEN 'Seiko' WHEN 1 THEN 'Canon' WHEN 2 THEN 'Local Artist'
         WHEN 3 THEN 'Vintage House' ELSE 'Collector Edition' END,
       x.price, x.price, greatest(50000, round(x.price * 0.02, 2)),
       CASE x.n % 6
         WHEN 0 THEN 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=1200&q=85'
         WHEN 1 THEN 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=85'
         WHEN 2 THEN 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=1200&q=85'
         WHEN 3 THEN 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1200&q=85'
         WHEN 4 THEN 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1200&q=85'
         ELSE 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85'
       END,
       'Dữ liệu kiểm thử DG #' || x.n || '. Không phải tài sản giao dịch thật.',
       u.name,
       CASE x.n % 5 WHEN 0 THEN 'Hà Nội' WHEN 1 THEN 'TP. Hồ Chí Minh'
         WHEN 2 THEN 'Đà Nẵng' WHEN 3 THEN 'Cần Thơ' ELSE 'Hải Phòng' END,
       x.starts_at, x.ends_at, x.status, u.id, now() - x.n * interval '1 hour'
FROM named x
JOIN app_users u ON u.email = 'auctioneer' || lpad(((x.n - 1) % 3 + 1)::text, 2, '0') || '@dg.test'
WHERE NOT EXISTS (SELECT 1 FROM auctions a WHERE a.name = x.auction_name);

-- Eight chronological bids on each LIVE and ENDED test auction (32 x 8 = 256 bids).
INSERT INTO bids(auction_id, bidder_id, amount, placed_at)
SELECT a.id,
       bidder.id,
       a.starting_price + a.bid_increment * b.bid_no,
       a.starts_at + b.bid_no * interval '5 minutes'
FROM auctions a
CROSS JOIN generate_series(1, 8) AS b(bid_no)
JOIN app_users bidder
  ON bidder.email = 'bidder' || lpad((((a.id + b.bid_no - 1) % 20) + 1)::text, 2, '0') || '@dg.test'
WHERE a.name LIKE 'DG TEST %'
  AND a.status IN ('LIVE', 'ENDED')
  AND NOT EXISTS (SELECT 1 FROM bids existing WHERE existing.auction_id = a.id);

-- Synchronize displayed current price and winner to the highest recorded test bid.
WITH winners AS (
    SELECT DISTINCT ON (b.auction_id) b.auction_id, b.amount, b.bidder_id
    FROM bids b JOIN auctions a ON a.id = b.auction_id
    WHERE a.name LIKE 'DG TEST %'
    ORDER BY b.auction_id, b.amount DESC, b.placed_at DESC, b.id DESC
)
UPDATE auctions a SET current_price = w.amount, winner_id = w.bidder_id
FROM winners w WHERE a.id = w.auction_id;

-- Refresh image URLs on test auctions already created by an earlier seed run.
UPDATE auctions a SET image_url = CASE
    WHEN a.category = 'Đồng hồ' THEN 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Máy ảnh' THEN 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Tác phẩm nghệ thuật' THEN 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Trang sức' THEN 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Đồ sưu tầm' THEN 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1200&q=85'
    ELSE 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85'
END
WHERE a.name LIKE 'DG TEST %';

-- Also repair passwords for DG test accounts created by an earlier seed version.
UPDATE app_users
SET password_hash = '$2a$10$LYuxuQ7N36u9/5IlVRQwo.fjf556PYNFvlG341/hvYvUyKoAjM34y'
WHERE email LIKE '%@dg.test';

COMMIT;

SELECT 'users' AS entity, count(*) AS total FROM app_users WHERE email LIKE '%@dg.test'
UNION ALL SELECT 'test auctions', count(*) FROM auctions WHERE name LIKE 'DG TEST %'
UNION ALL SELECT 'bids on test auctions', count(*) FROM bids b JOIN auctions a ON a.id=b.auction_id WHERE a.name LIKE 'DG TEST %';
