-- Add category-matched demo photos to existing DG TEST auctions.
UPDATE auctions a SET image_url = CASE
    WHEN a.category = 'Đồng hồ' THEN 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Máy ảnh' THEN 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Tác phẩm nghệ thuật' THEN 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Trang sức' THEN 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1200&q=85'
    WHEN a.category = 'Đồ sưu tầm' THEN 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1200&q=85'
    ELSE 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85'
END
WHERE a.name LIKE 'DG TEST %';

SELECT id, name, category, image_url
FROM auctions
WHERE name LIKE 'DG TEST %'
ORDER BY id;
