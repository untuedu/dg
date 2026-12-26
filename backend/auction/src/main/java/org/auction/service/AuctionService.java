package org.auction.service;

import org.auction.api.ApiModels.*;
import org.auction.domain.*;
import org.auction.repo.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Service
public class AuctionService {
    private final AuctionRepository auctions;
    private final BidRepository bids;
    private final SimpMessagingTemplate socket;

    public AuctionService(AuctionRepository auctions, BidRepository bids, SimpMessagingTemplate socket) {
        this.auctions = auctions;
        this.bids = bids;
        this.socket = socket;
    }

    @Transactional(readOnly = true)
    public List<AuctionView> list() {
        return auctions.findAllByOrderByCreatedAtDesc().stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public AuctionView get(Long id) {
        return view(auctions.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên đấu giá.")));
    }

    @Transactional
    public AuctionView create(AuctionRequest r, AppUser seller) {
        if (!r.endsAt().isAfter(r.startsAt()))
            throw new IllegalArgumentException("Thời gian kết thúc phải sau thời gian bắt đầu.");
        Auction a = auctions.save(new Auction(r.name(), r.category(), r.maker(), r.startingPrice(), r.bidIncrement(), r.imageUrl(), r.description(), seller.getName(), r.location(), r.startsAt(), r.endsAt(), seller));
        return view(a);
    }

    @Transactional
    public BidView placeBid(Long auctionId, BigDecimal amount, AppUser bidder) {
        Auction a = auctions.lockById(auctionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên đấu giá."));
        Instant now = Instant.now();
        a.activate();
        if (!"LIVE".equals(a.getStatus()) || now.isBefore(a.getStartsAt()) || !now.isBefore(a.getEndsAt()))
            throw new IllegalArgumentException("Phiên đấu giá chưa mở hoặc đã kết thúc.");
        if (a.getSeller() != null && a.getSeller().getId().equals(bidder.getId()))
            throw new IllegalArgumentException("Người bán không thể trả giá cho tài sản của mình.");
        BigDecimal minimum = a.getCurrentPrice().add(a.getBidIncrement());
        if (amount.compareTo(minimum) < 0)
            throw new IllegalArgumentException("Giá trả tối thiểu là " + minimum.toPlainString() + ".");
        a.recordBid(amount, bidder);
        Bid bid = bids.save(new Bid(a, bidder, amount));
        BidView bv = bidView(bid);
        AuctionView av = view(a);
        socket.convertAndSend("/topic/auctions/" + a.getId(), new AuctionUpdate("BID_PLACED", av, bv));
        socket.convertAndSend("/topic/auctions/" + a.getId() + "/bids", bv);
        return bv;
    }

    @Transactional(readOnly = true)
    public List<BidView> history(Long auctionId) {
        if (!auctions.existsById(auctionId)) throw new IllegalArgumentException("Không tìm thấy phiên đấu giá.");
        return bids.findByAuctionIdOrderByPlacedAtDesc(auctionId).stream().map(this::bidView).toList();
    }

    @Transactional(readOnly = true)
    public List<BidView> historyFor(AppUser user) {
        return bids.findByBidderIdOrderByPlacedAtDesc(user.getId()).stream().map(this::bidView).toList();
    }

    @Transactional(readOnly = true)
    public List<BidView> historyForSeller(AppUser seller) {
        return bids.findByAuction_Seller_IdOrderByPlacedAtDesc(seller.getId()).stream().map(this::bidView).toList();
    }

    @Transactional(readOnly = true)
    public List<BidView> historyAll() {
        return bids.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "placedAt")).stream().map(this::bidView).toList();
    }

    @Transactional(readOnly = true)
    public List<ChartPoint> chart(Long auctionId) {
        return bids.findByAuctionIdOrderByPlacedAtDesc(auctionId).stream().sorted(java.util.Comparator.comparing(Bid::getPlacedAt)).map(b -> new ChartPoint(b.getPlacedAt(), b.getAmount())).toList();
    }

    @Transactional
    public int closeExpired() {
        int n = 0;
        for (Auction a : auctions.findByStatusAndEndsAtLessThanEqual("LIVE", Instant.now())) {
            a.close();
            socket.convertAndSend("/topic/auctions/" + a.getId(), new AuctionUpdate("AUCTION_ENDED", view(a), null));
            n++;
        }
        for (Auction a : auctions.findByStatusAndStartsAtLessThanEqual("SCHEDULED", Instant.now())) {
            a.activate();
            n++;
        }
        return n;
    }

    private AuctionView view(Auction a) {
        UserView w = a.getWinner() == null ? null : new UserView(a.getWinner().getId(), a.getWinner().getName(), a.getWinner().getEmail(), a.getWinner().getRole());
        return new AuctionView(a.getId(), a.getName(), a.getCategory(), a.getMaker(), a.getStartingPrice(), a.getCurrentPrice(), a.getBidIncrement(), a.getImageUrl(), a.getDescription(), a.getSellerName(), a.getLocation(), a.getStartsAt(), a.getEndsAt(), a.getStatus(), bids.countByAuctionId(a.getId()), w, a.getCreatedAt(), a.getSeller() == null ? null : a.getSeller().getId());
    }

    private BidView bidView(Bid b) {
        AppUser u = b.getBidder();
        return new BidView(b.getId(), b.getAuction().getId(), b.getAuction().getName(), new UserView(u.getId(), u.getName(), u.getEmail(), u.getRole()), b.getAmount(), b.getPlacedAt());
    }
}
