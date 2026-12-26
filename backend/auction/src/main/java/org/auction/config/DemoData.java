//package org.auction.config;
//
//import org.auction.domain.*;
//import org.auction.repo.*;
//import org.springframework.boot.CommandLineRunner;
//import org.springframework.security.crypto.password.PasswordEncoder;
//import org.springframework.stereotype.Component;
//import java.math.BigDecimal;
//import java.time.Instant;
//import java.util.List;
//
//@Component
//public class DemoData implements CommandLineRunner {
//    private final UserRepository users;
//    private final AuctionRepository auctions;
//    private final BidRepository bids;
//    private final CategoryRepository categories;
//    private final PasswordEncoder encoder;
//
//    public DemoData(UserRepository users, AuctionRepository auctions, BidRepository bids,
//                    CategoryRepository categories, PasswordEncoder encoder) {
//        this.users = users;
//        this.auctions = auctions;
//        this.bids = bids;
//        this.categories = categories;
//        this.encoder = encoder;
//    }
//
//    @Override
//    public void run(String... args) {
//        AppUser bidder = users.findByEmailIgnoreCase("demo@bidora.vn")
//                .orElseGet(() -> users.save(new AppUser("Bidora Demo", "demo@bidora.vn", encoder.encode("Bidora123!"), "BIDDER")));
//        AppUser secondBidder = users.findByEmailIgnoreCase("bidder2@bidora.vn")
//                .orElseGet(() -> users.save(new AppUser("Bidora Bidder", "bidder2@bidora.vn", encoder.encode("BidoraBidder123!"), "BIDDER")));
//        users.findByEmailIgnoreCase("admin@bidora.vn")
//                .orElseGet(() -> users.save(new AppUser("Bidora Admin", "admin@bidora.vn", encoder.encode("BidoraAdmin123!"), "ADMIN")));
//        AppUser seller = users.findByEmailIgnoreCase("auctioneer@bidora.vn")
//                .orElseGet(() -> users.save(new AppUser("Bidora Auctioneer", "auctioneer@bidora.vn", encoder.encode("Auctioneer123!"), "AUCTIONEER")));
//
//        for (String name : List.of("Đồng hồ", "Máy ảnh", "Thời trang", "Bất động sản", "Nghệ thuật", "Khác")) {
//            categories.findByNameIgnoreCase(name).orElseGet(() -> categories.save(new AssetCategory(name)));
//        }
//
//        if (auctions.count() == 0) {
//            Instant now = Instant.now();
//            auctions.saveAll(List.of(
//                    new Auction("Rolex Submariner Date 126610LN", "Đồng hồ", "Rolex",
//                            new BigDecimal("125000000"), new BigDecimal("1000000"),
//                            "https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=1000&q=85",
//                            "Rolex Submariner Date chính hãng, đầy đủ hộp và thẻ bảo hành quốc tế.",
//                            "Minh Luxury", "TP. Hồ Chí Minh", now.minusSeconds(600), now.plusSeconds(3600), seller),
//                    new Auction("Leica M11-P — Silver Chrome", "Máy ảnh", "Leica",
//                            new BigDecimal("98500000"), new BigDecimal("500000"),
//                            "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85",
//                            "Máy ảnh Leica M11-P cảm biến 60MP, tình trạng đẹp.",
//                            "Camera House", "Hà Nội", now.minusSeconds(300), now.plusSeconds(7200), seller)));
//        }
//
//        Instant now = Instant.now();
//        Auction rolex = auctions.findAll().stream().filter(a -> a.getName().equals("Rolex Submariner Date 126610LN")).findFirst().orElse(null);
//        Auction leica = auctions.findAll().stream().filter(a -> a.getName().equals("Leica M11-P — Silver Chrome")).findFirst().orElse(null);
//        seedHistory(rolex, List.of(
//                new Bid(rolex, secondBidder, new BigDecimal("126000000"), now.minusSeconds(180)),
//                new Bid(rolex, bidder, new BigDecimal("127000000"), now.minusSeconds(90))));
//        seedHistory(leica, List.of(
//                new Bid(leica, secondBidder, new BigDecimal("99000000"), now.minusSeconds(120)),
//                new Bid(leica, bidder, new BigDecimal("99500000"), now.minusSeconds(45))));
//    }
//
//    private void seedHistory(Auction auction, List<Bid> history) {
//        if (auction == null || bids.countByAuctionId(auction.getId()) > 0) return;
//        for (Bid bid : history) auction.recordBid(bid.getAmount(), bid.getBidder());
//        auctions.save(auction);
//        bids.saveAll(history);
//    }
//}
