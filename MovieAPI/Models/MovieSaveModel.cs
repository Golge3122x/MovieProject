namespace MovieAPI.Models
{
    using System.ComponentModel.DataAnnotations;

    public class MovieSaveModel
    {
        public int MovieID { get; set; }
        public bool? IsSeries { get; set; }
        public Core.DTOs.MovieTypeChange? TypeChange { get; set; }
        [Required, MaxLength(255)]
        public string MovieName { get; set; } = string.Empty;
        public string? Description { get; set; }
        [MaxLength(1000)]
        public string PhotoPath { get; set; } = string.Empty;
        [MaxLength(1000)]
        public string? VideoPath { get; set; }
        [Range(0, 10)]
        public decimal MovieIMDBPoint { get; set; }
        public int[]? CategoryIDs { get; set; }
        public int[]? DirectorIDs { get; set; }
        public Core.DTOs.MovieRoleDTO[]? Cast { get; set; }
    }

    public class MovieUploadModel
    {
        [Required]
        public required IFormFile Poster { get; set; }
        [Required]
        public required string Movie { get; set; }
    }
}
