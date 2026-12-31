namespace MovieAPI.Models
{
    using System.ComponentModel.DataAnnotations;

    public class DirectorSaveModel
    {
        public int DirectorID { get; set; }
        [Required, MaxLength(50)]
        public string FirstName { get; set; } = string.Empty;
        [Required, MaxLength(50)]
        public string LastName { get; set; } = string.Empty;
        public string? Biography { get; set; } = string.Empty;
        public DateOnly? BirthDate { get; set; }
        [MaxLength(1000)]
        public string? PhotoPath { get; set; } = string.Empty;
    }

    public class DirectorUploadModel : DirectorSaveModel
    {
        public required IFormFile Photo { get; set; }
    }
}
