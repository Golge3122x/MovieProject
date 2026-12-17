using Core.DTOs;
using Microsoft.IdentityModel.Tokens;
using MovieAPI.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Text;

namespace MovieAPI.Services
{
    public class TokenService
    {
        public static string GetToken(IConfiguration _configuration, LoginDTO login)
        {
            string issuer = _configuration["Jwt:Issuer"] ?? "";
            string audience = _configuration["Jwt:Audience"] ?? "";
            var key = Encoding.ASCII.GetBytes(_configuration["Jwt:Key"] ?? "");
            int expiresMinute = Convert.ToInt32(_configuration["Jwt:AccessToken_Expires_Minutes"]);

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = ClaimService.CreateUserClaims(login),
                Expires = DateTime.UtcNow.AddMinutes(expiresMinute),
                Issuer = issuer,
                Audience = audience,
                SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256)

            };
            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);

            return tokenHandler.WriteToken(token);
        }
        public static RefreshTokenCheckModel GenerateToken(IConfiguration configuration, LoginDTO login)
        {
            RefreshTokenCheckModel token = new RefreshTokenCheckModel()
            {
                AccessToken = GetToken(configuration, login),
                RefreshToken = login.RefreshToken
            };
            return token;
        }
    }
}
