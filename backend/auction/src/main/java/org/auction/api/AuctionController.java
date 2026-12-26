package org.auction.api;

import jakarta.validation.Valid;
import org.auction.api.ApiModels.*;
import org.auction.domain.AppUser;
import org.auction.service.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api")
public class AuctionController {
    private final AuctionService service;
    private final SessionService sessions;

    public AuctionController(AuctionService service, SessionService sessions) {
        this.service = service;
        this.sessions = sessions;
    }

    @GetMapping("/auctions")
    public List<AuctionView> list() {
        return service.list();
    }

    @GetMapping("/auctions/{id}")
    public AuctionView get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping("/auctions")
    @PreAuthorize("hasAnyRole('AUCTIONEER','ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public AuctionView create(@Valid @RequestBody AuctionRequest r, Authentication auth) {
        return service.create(r, current(auth));
    }

    @PostMapping("/auctions/{id}/bids")
    @PreAuthorize("hasAnyRole('BIDDER','ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public BidView bid(@PathVariable Long id, @Valid @RequestBody BidRequest r, Authentication auth) {
        return service.placeBid(id, r.amount(), current(auth));
    }

    @GetMapping("/auctions/{id}/bids")
    public List<BidView> bids(@PathVariable Long id) {
        return service.history(id);
    }

    @GetMapping("/auctions/{id}/chart")
    public List<ChartPoint> chart(@PathVariable Long id) {
        return service.chart(id);
    }

    @GetMapping("/me/bids")
    @PreAuthorize("hasRole('BIDDER')")
    public List<BidView> mine(Authentication auth) {
        return service.historyFor(current(auth));
    }

    @GetMapping("/auctioneer/bids")
    @PreAuthorize("hasAnyRole('AUCTIONEER','ADMIN')")
    public List<BidView> sellerBids(Authentication auth) {
        return service.historyForSeller(current(auth));
    }

    @GetMapping("/admin/bids")
    @PreAuthorize("hasRole('ADMIN')")
    public List<BidView> allBids() {
        return service.historyAll();
    }

    @GetMapping("/me")
    public UserView me(Authentication auth) {
        AppUser u = current(auth);
        return new UserView(u.getId(), u.getName(), u.getEmail(), u.getRole());
    }

    private AppUser current(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof AppUser u))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để thực hiện thao tác này.");
        return u;
    }
}
