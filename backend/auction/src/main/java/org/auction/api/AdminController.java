package org.auction.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.auction.domain.*;
import org.auction.repo.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {
    private final UserRepository users;
    private final AuctionRepository auctions;
    private final BidRepository bids;
    private final CategoryRepository categories;

    public AdminController(UserRepository users, AuctionRepository auctions, BidRepository bids, CategoryRepository categories) {
        this.users = users;
        this.auctions = auctions;
        this.bids = bids;
        this.categories = categories;
    }

    public record UserRow(Long id, String name, String email, String role, boolean enabled, Instant createdAt) {
    }

    public record CategoryRow(Long id, String name, boolean active) {
    }

    public record CategoryRequest(@NotBlank String name) {
    }

    public record RoleRequest(@NotBlank String role) {
    }

    @GetMapping("/users")
    public List<UserRow> users() {
        return users.findAll().stream().map(u -> new UserRow(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.isEnabled(), u.getCreatedAt())).toList();
    }

    @PatchMapping("/users/{id}/status")
    public UserRow setUserStatus(@PathVariable Long id, @RequestParam boolean enabled) {
        AppUser u = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng."));
        u.setEnabled(enabled);
        users.save(u);
        return new UserRow(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.isEnabled(), u.getCreatedAt());
    }

    @PatchMapping("/users/{id}/role")
    public UserRow setUserRole(@PathVariable Long id, @Valid @RequestBody RoleRequest r, Authentication auth) {
        AppUser u = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng."));
        if (auth != null && auth.getPrincipal() instanceof AppUser actor && actor.getId().equals(id))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể thay đổi vai trò của chính mình.");
        String role = r.role().trim().toUpperCase();
        if (!List.of("BIDDER", "AUCTIONEER", "ADMIN").contains(role))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò không hợp lệ.");
        u.setRole(role);
        users.save(u);
        return new UserRow(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.isEnabled(), u.getCreatedAt());
    }

    @GetMapping("/categories")
    public List<CategoryRow> categories() {
        return categories.findAll().stream().map(c -> new CategoryRow(c.getId(), c.getName(), c.isActive())).toList();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryRow addCategory(@Valid @RequestBody CategoryRequest r) {
        if (categories.findByNameIgnoreCase(r.name()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Danh mục đã tồn tại.");
        AssetCategory c = categories.save(new AssetCategory(r.name()));
        return new CategoryRow(c.getId(), c.getName(), c.isActive());
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        if (!categories.existsById(id))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy danh mục.");
        categories.deleteById(id);
    }

    @DeleteMapping("/auctions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteAuction(@PathVariable Long id) {
        if (!auctions.existsById(id))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiên đấu giá.");
        bids.deleteByAuctionId(id);
        auctions.deleteById(id);
    }
}
