namespace MovieAPI.Models
{
    public class DirectorSaveModel
    {
        public int DirectorID { get; set; }
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? Biography { get; set; } = string.Empty;
        public DateOnly? BirthDate { get; set; }
        public string? PhotoPath { get; set; } = string.Empty;
    }
}
