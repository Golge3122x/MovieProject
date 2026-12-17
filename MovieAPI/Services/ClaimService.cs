using Core.DTOs;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace MovieAPI.Services
{
    public class ClaimService
    {
        public static ClaimsIdentity CreateUserClaims(LoginDTO login)
        {
            var claims = new List<Claim>
            {
                new(nameof (login.UserID), login.UserID.ToString()),
                new(nameof (login.UserName), login.UserName.ToString()),
                new(nameof (login.FullName), login.FullName.ToString()),
                new(nameof (login.RoleID), login.RoleID.ToString())


            };
            var claimsIdentity = new ClaimsIdentity(claims, "user_claims");

            return claimsIdentity;
        }

        public static LoginDTO? GetUserClaims(ClaimsPrincipal claimsPrincipal)
        {
            var claims = claimsPrincipal.Claims.ToList();

            if (claims == null || claims.Count == 0)
            {
                return null;
            }

            LoginDTO result = new()
            {
                UserID = Convert.ToInt32(claims.First(i => i.Type == nameof(result.UserID)).Value),
                UserName = claims.First(i => i.Type == nameof(result.UserName)).Value.ToString(),
                FullName = claims.First(i => i.Type == nameof(result.FullName)).Value.ToString(),
                RoleID = Convert.ToBoolean(claims.First(i => i.Type == nameof(result.RoleID)).Value)
            };
            return result;
        }

        public static ClaimsPrincipal? GetPrincipalFromExpiredToken(IConfiguration configuration, string token)
        {
            var issuer = configuration["Jwt:Issuer"];
            var audience = configuration["Jwt:Audience"];
            var key = configuration["Jwt:Key"] ?? "";

            var tokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = false,
                ValidateIssuerSigningKey = true,
                ValidIssuer = issuer,
                ValidAudience = audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key))
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            try
            {
                var principal = tokenHandler.ValidateToken(token, tokenValidationParameters, out var securityToken);
                if (securityToken is not JwtSecurityToken jwtSecurityToken ||
                    !jwtSecurityToken.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
                {
                    return null;
                }
                return principal;
            }
            catch (Exception)
            {
                return null;
            }
        }
    }
}
