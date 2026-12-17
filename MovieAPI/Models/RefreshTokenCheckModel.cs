namespace MovieAPI.Models
{
    public class RefreshTokenCheckModel
    {
        public string AccessToken { get; set; } = string.Empty;
        public Guid RefreshToken { get; set; }
    }
}
