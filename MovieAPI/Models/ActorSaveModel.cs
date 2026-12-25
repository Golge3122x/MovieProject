namespace MovieAPI.Models
{
    using System.ComponentModel.DataAnnotations;

    public class ActorSaveModel
    {
        public int ActorId { get; set; }
        [Required, MaxLength(50)]
        public string FirstName { get; set; } = string.Empty;
        [Required, MaxLength(50)]
        public string LastName { get; set; } = string.Empty;
        public string? Biography { get; set; }
        public DateOnly? BirthDate { get; set; }
        [MaxLength(1000)]
        public string? PhotoPath { get; set; }
    }

    public class ActorUploadModel : ActorSaveModel
    {
        public required IFormFile Photo { get; set; }
    }
}
