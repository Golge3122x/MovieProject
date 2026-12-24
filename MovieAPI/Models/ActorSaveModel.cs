namespace MovieAPI.Models
{
    public class ActorSaveModel
    {
        public int ActorId { get; set; }
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string Biography { get; set; } = string.Empty;
        public DateOnly BirthDate { get; set; }
        public string PhotoPath { get; set; } = string.Empty;
    }
}
