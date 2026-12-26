package org.auction.api;

import jakarta.validation.Valid;
import org.auction.api.ApiModels.*;
import org.auction.domain.AppUser;
import org.auction.repo.UserRepository;
import org.auction.service.SessionService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SessionService sessions;

    public AuthController(UserRepository users, PasswordEncoder encoder, SessionService sessions) {
        this.users = users;
        this.encoder = encoder;
        this.sessions = sessions;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest r) {
        if (users.findByEmailIgnoreCase(r.email()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được đăng ký.");
        String role = r.role() == null || r.role().isBlank() ? "BIDDER" : r.role().trim().toUpperCase();
        AppUser u = users.save(new AppUser(r.name().trim(), r.email().trim().toLowerCase(), encoder.encode(r.password()), role));
        return response(u);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest r) {
        AppUser u = users.findByEmailIgnoreCase(r.email()).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác."));
        if (!u.isEnabled() || !encoder.matches(r.password(), u.getPasswordHash()))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác.");
        return response(u);
    }

    @PostMapping("/logout")
    public void logout(@RequestHeader(value = "Authorization", required = false) String auth) {
        if (auth != null && auth.startsWith("Bearer ")) sessions.revoke(auth.substring(7));
    }

    private AuthResponse response(AppUser u) {
        return new AuthResponse(sessions.create(u), new UserView(u.getId(), u.getName(), u.getEmail(), u.getRole()));
    }
}
