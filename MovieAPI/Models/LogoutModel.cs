namespace MovieAPI.Models
{
    public class LogoutModel
    {
        public Guid RefreshToken { get; set; }
        public bool LogoutAllDevices { get; set; }
    }
}
